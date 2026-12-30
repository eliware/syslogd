import { expect, test } from "@jest/globals";
import informational from "../../src/cli/informational.mjs";

test("selects offline output for help and version requests only", () => {
  expect(informational({ help: true })).toContain("Usage: syslog-cli");
  expect(informational({ version: true }, "1.2.3")).toBe("1.2.3");
  expect(informational({ follow: true })).toBeUndefined();
});
