import { expect, test } from "@jest/globals";
import loadApplicationConfig from "../../src/backend/config.mjs";
import loadCollectorConfig from "../../src/backend/syslog/config.mjs";

test.each([
  ["configured values", { PORT: "8080", LOG_LEVEL: "debug" }, 8080, "debug"],
  ["default values", {}, 1090, "info"],
])("maps %s to the application configuration", (_name, environment, tcpEndpoint, logLevel) => {
  expect(loadApplicationConfig({ environment })).toEqual({
    tcpEndpoint,
    logLevel,
    collector: loadCollectorConfig(environment),
  });
});

test("rejects a log level that the logger does not support", () => {
  expect(() => loadApplicationConfig({ environment: { LOG_LEVEL: "noisy" } })).toThrow(
    "LOG_LEVEL must be one of: error, warn, info, http, verbose, debug, silly",
  );
});
