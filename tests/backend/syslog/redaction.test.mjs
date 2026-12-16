import { test, expect } from "@jest/globals";
import redactMessage from "../../../src/backend/syslog/redaction.mjs";
test("redacts text and structured credentials", () => {
  for (const input of [
    "password=hidden",
    '{"password":"hidden"',
    '[{"secret":"hidden"}]',
    '{"nested":{"api_key":"hidden","text":"password=hidden"}}',
  ]) {
    expect(redactMessage(input)).not.toContain("hidden");
  }
});
