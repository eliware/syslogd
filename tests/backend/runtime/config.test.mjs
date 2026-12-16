import { expect, jest, test } from "@jest/globals";
import loadRuntimeConfig from "../../../src/backend/runtime/config.mjs";
import { runtimeDependencies } from "../../../src/backend/runtime/wiring.mjs";
import loadCollectorConfig from "../../../src/backend/syslog/config.mjs";

test("loads environment values before assembling application configuration", () => {
  const loadEnvironment = jest.fn();

  expect(
    loadRuntimeConfig({
      environment: { PORT: "8080", LOG_LEVEL: "debug" },
      loadEnvironment,
    }),
  ).toEqual({
    tcpEndpoint: 8080,
    logLevel: "debug",
    collector: loadCollectorConfig({ PORT: "8080", LOG_LEVEL: "debug" }),
  });
  expect(loadEnvironment).toHaveBeenCalledTimes(1);
});

test("loads application configuration from the process environment", () => {
  const originalPort = process.env.PORT;
  const originalLogLevel = process.env.LOG_LEVEL;
  process.env.PORT = "8080";
  process.env.LOG_LEVEL = "debug";

  try {
    expect(runtimeDependencies.loadConfig()).toEqual({
      tcpEndpoint: 8080,
      logLevel: "debug",
      collector: loadCollectorConfig(process.env),
    });
  } finally {
    if (originalPort === undefined) delete process.env.PORT;
    else process.env.PORT = originalPort;
    if (originalLogLevel === undefined) delete process.env.LOG_LEVEL;
    else process.env.LOG_LEVEL = originalLogLevel;
  }
});
