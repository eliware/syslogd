import { expect, test } from "@jest/globals";
import validateApplicationConfig from "../../../src/backend/config/validation.mjs";

test("returns a valid application configuration", () => {
  const configuration = { tcpEndpoint: 1090, logLevel: "info" };

  expect(validateApplicationConfig(configuration)).toBe(configuration);
});

test("rejects a TCP endpoint outside its supported range", () => {
  expect(() => validateApplicationConfig({ tcpEndpoint: 65536, logLevel: "info" })).toThrow(
    "tcpEndpoint must be an integer from 1 through 65535",
  );
});

test("rejects an unsupported logger level", () => {
  expect(() => validateApplicationConfig({ tcpEndpoint: 1090, logLevel: "noisy" })).toThrow(
    "LOG_LEVEL must be one of: error, warn, info, http, verbose, debug, silly",
  );
});
