import { expect, test } from "@jest/globals";
import help from "../../src/cli/help.mjs";

test("documents the CLI commands and options", () => {
  expect(help).toContain("Usage: syslog-cli logs [options]");
  expect(help).toContain("--follow, -f");
  expect(help).toContain("--version, -v");
});
