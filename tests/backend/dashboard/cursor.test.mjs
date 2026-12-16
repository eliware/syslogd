import { expect, test } from "@jest/globals";
import createCursorCodec from "../../../src/backend/dashboard/cursor.mjs";

const { encode, decode, validTable } = createCursorCodec();

test("round trips a table and a large identifier", () => {
  expect(decode(encode("syslog_v2_20261216", "18446744073709551615"))).toEqual({
    table: "syslog_v2_20261216",
    id: "18446744073709551615",
  });
  expect(validTable("syslog_v2_20261216")).toBe(true);
  expect(validTable(null)).toBe(false);
});

test.each([
  "invalid",
  Buffer.from("{}").toString("base64url"),
  encode("other", 1),
  encode("syslog_v2_20261216", "bad"),
])("rejects an invalid cursor", (cursor) => {
  expect(decode(cursor)).toBeNull();
});
