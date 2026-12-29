import { expect, test } from "@jest/globals";
import createCursorCodec from "../../../src/backend/dashboard/cursor.mjs";

const { encode, decode } = createCursorCodec();

test("round trips a table and a large identifier", () => {
  expect(decode(encode("syslog_v2_20261216", "18446744073709551615"))).toEqual({
    table: "syslog_v2_20261216",
    id: "18446744073709551615",
  });
});
