import { expect, test } from "@jest/globals";
import createValidation from "../../../../src/backend/dashboard/cursor/validation.mjs";

const { decode, validTable } = createValidation();
const encode = (...parts) => Buffer.from(JSON.stringify(parts)).toString("base64url");

test("checks daily table names", () => {
  expect(validTable("syslog_v2_20261216")).toBe(true);
  expect(validTable(null)).toBe(false);
});

test.each([
  "invalid",
  Buffer.from("{}").toString("base64url"),
  encode("other", 1),
  encode("syslog_v2_20261216", "bad"),
  encode("syslog_v2_20261216", 1),
])("rejects an invalid cursor", (cursor) => {
  expect(decode(cursor)).toBeNull();
});
