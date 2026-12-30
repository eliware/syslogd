import { expect, test } from "@jest/globals";
import help from "../../src/cli/help.mjs";

test("documents the CLI commands and options", () => {
  expect(help).toContain("Usage: syslog-cli logs [options]");
  expect(help).toContain("SYSLOGD_API_TOKEN");
  expect(help).toContain("SYSLOGD_API_URL defaults to http://127.0.0.1:1090");
  expect(help).toContain("unknown");
  expect(help).toContain("--follow, -f");
  expect(help).toContain("--version, -v");
});
