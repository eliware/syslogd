import { expect, test } from "@jest/globals";
import loadCollectorConfig from "../../../src/backend/syslog/config.mjs";

test("loads collector defaults and environment values", () => {
  expect(loadCollectorConfig({})).toEqual({
    port: 514,
    database: { host: "localhost", port: 3306, user: "syslog", password: "", database: "syslog" },
  });
  expect(
    loadCollectorConfig({
      SYSLOG_PORT: "1514",
      MYSQL_HOSTNAME: "db",
      MYSQL_PORT: "3307",
      MYSQL_USERNAME: "collector",
      MYSQL_PASSWORD: "example",
      MYSQL_DATABASE: "logs",
    }),
  ).toEqual({
    port: 1514,
    database: { host: "db", port: 3307, user: "collector", password: "example", database: "logs" },
  });
});

test.each(["0", "65536", "bad", "1.5"])("rejects invalid port %s", (port) => {
  expect(() => loadCollectorConfig({ SYSLOG_PORT: port })).toThrow("SYSLOG_PORT");
  expect(() => loadCollectorConfig({ MYSQL_PORT: port })).toThrow("MYSQL_PORT");
});

test("verifies the database certificate when TLS is enabled", () => {
  expect(loadCollectorConfig({ MYSQL_TLS: "true" }).database.ssl).toEqual({
    rejectUnauthorized: true,
    verifyIdentity: true,
  });
});
