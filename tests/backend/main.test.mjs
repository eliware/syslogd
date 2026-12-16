import { expect, jest, test } from "@jest/globals";
import startWebApplication from "../../src/backend/main.mjs";
import validateApplicationConfig from "../../src/backend/config/validation.mjs";

function dependencies(configuration = { tcpEndpoint: 1090, logLevel: "info" }) {
  configuration = { ...configuration, collector: { port: 514, database: {} } };
  const server = {
    listen: jest.fn().mockResolvedValue(undefined),
    close: jest.fn().mockResolvedValue(undefined),
  };
  const log = { info: jest.fn() };
  const signals = {};
  const shutdown = jest.fn();
  const database = { check: jest.fn().mockResolvedValue(undefined), close: jest.fn() };
  const collector = {
    start: jest.fn().mockResolvedValue(undefined),
    stop: jest.fn(),
    isReady: jest.fn(() => true),
  };
  const removeSignalHandlers = jest.fn();
  let readiness;
  let initialReadiness;
  return {
    server,
    log,
    signals,
    shutdown,
    database,
    collector,
    removeSignalHandlers,
    get readiness() {
      return readiness;
    },
    get initialReadiness() {
      return initialReadiness;
    },
    values: {
      loadConfig: jest.fn(() => configuration),
      validateConfig: jest.fn((configuration) => validateApplicationConfig(configuration)),
      createLogger: jest.fn(() => log),
      registerHandlers: jest.fn(),
      registerSignals: jest.fn((value) => {
        Object.assign(signals, value);
        return { removeHandlers: removeSignalHandlers };
      }),
      createServer: jest.fn(() => server),
      createDatabase: jest.fn(() => database),
      createCollector: jest.fn(() => collector),
      validateAssetRoots: jest.fn(),
      registerDashboardRoutes: jest.fn(),
      registerWebRoutes: jest.fn(),
      registerNotFoundHandler: jest.fn(),
      registerApiExampleRoutes: jest.fn(),
      registerStatusRoutes: jest.fn((_server, state) => {
        readiness = state;
        initialReadiness = state.ready;
      }),
      createShutdownHook: jest.fn(() => shutdown),
      resolve: jest.fn((path) => `/app/${path}`),
    },
  };
}

test.each([
  [undefined, 1090],
  ["8080", 8080],
])("starts on configured TCP endpoint %s", async (configured, tcpEndpoint) => {
  const deps = dependencies({ tcpEndpoint, logLevel: "info" });
  await expect(startWebApplication(deps.values)).resolves.toBe(deps.server);
  expect(deps.values.loadConfig).toHaveBeenCalledTimes(1);
  expect(deps.values.validateConfig).toHaveBeenCalledWith({
    tcpEndpoint,
    logLevel: "info",
    collector: { port: 514, database: {} },
  });
  expect(deps.values.createServer).toHaveBeenCalledTimes(1);
  expect(deps.values.createServer.mock.calls[0]).toEqual([]);
  expect(deps.values.validateAssetRoots).toHaveBeenCalledWith({
    publicRoot: "/app/public",
    buildRoot: "/app/dist",
  });
  expect(deps.values.registerWebRoutes).toHaveBeenCalledWith(deps.server, {
    publicRoot: "/app/public",
    buildRoot: "/app/dist",
  });
  expect(deps.values.registerNotFoundHandler).toHaveBeenCalledWith(deps.server);
  expect(deps.values.registerApiExampleRoutes).toHaveBeenCalledWith(deps.server);
  expect(deps.values.registerStatusRoutes).toHaveBeenCalledWith(deps.server, deps.readiness);
  expect(deps.values.registerNotFoundHandler.mock.invocationCallOrder[0]).toBeGreaterThan(
    deps.values.registerApiExampleRoutes.mock.invocationCallOrder[0],
  );
  expect(deps.values.registerNotFoundHandler.mock.invocationCallOrder[0]).toBeGreaterThan(
    deps.values.registerStatusRoutes.mock.invocationCallOrder[0],
  );
  expect(deps.initialReadiness).toBe(false);
  expect(deps.values.createShutdownHook).toHaveBeenCalledWith({
    server: deps.server,
    collector: deps.collector,
    database: deps.database,
    readiness: deps.readiness,
    log: deps.log,
  });
  expect(deps.collector.start).toHaveBeenCalledTimes(1);
  expect(deps.server.listen).toHaveBeenCalledWith({ port: tcpEndpoint, host: "0.0.0.0" });
  expect(deps.readiness.ready).toBe(true);
  expect(typeof deps.signals.shutdownHook).toBe("function");
  expect(deps.signals.shutdownHook).toBe(deps.shutdown);
});

test("uses the configured log level", async () => {
  const deps = dependencies({ tcpEndpoint: 8081, logLevel: "debug" });
  await startWebApplication(deps.values);
  expect(deps.values.createLogger).toHaveBeenCalledWith({ level: "debug" });
});

test("rejects invalid configuration before creating the server", async () => {
  const deps = dependencies({ tcpEndpoint: 65536, logLevel: "info" });

  await expect(startWebApplication(deps.values)).rejects.toThrow(
    "tcpEndpoint must be an integer from 1 through 65535",
  );

  expect(deps.values.validateAssetRoots).not.toHaveBeenCalled();
  expect(deps.values.createServer).not.toHaveBeenCalled();
});

test("closes the server and removes signal handlers when startup fails", async () => {
  const startupError = new Error("listen failed");
  const deps = dependencies();
  deps.server.listen.mockRejectedValue(startupError);

  await expect(startWebApplication(deps.values)).rejects.toBe(startupError);

  expect(deps.shutdown).toHaveBeenCalledTimes(1);
  expect(deps.removeSignalHandlers).toHaveBeenCalledTimes(1);
  expect(deps.readiness.ready).toBe(false);
});

test("retains the startup error when shutdown also fails", async () => {
  const startupError = new Error("listen failed");
  const cleanupError = new Error("close failed");
  const deps = dependencies();
  deps.server.listen.mockRejectedValue(startupError);
  deps.shutdown.mockRejectedValue(cleanupError);

  await expect(startWebApplication(deps.values)).rejects.toMatchObject({
    name: "AggregateError",
    errors: [startupError, cleanupError],
    cause: startupError,
  });

  expect(deps.removeSignalHandlers).toHaveBeenCalledTimes(1);
});
