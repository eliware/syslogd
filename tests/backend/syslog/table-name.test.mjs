import { expect, test } from "@jest/globals";
import getTableName from "../../../src/backend/syslog/table-name.mjs";

test("uses the local date and pads the month and day", () => {
  expect(getTableName(new Date(2026, 0, 2))).toBe("syslog_v2_20260102");
  expect(getTableName()).toMatch(/^syslog_v2_\d{8}$/);
});
