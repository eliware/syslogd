import { expect, test } from "@jest/globals";
import getTableName from "../../../src/backend/syslog/table-name.mjs";

test("uses the local date and pads the month and day", () => {
  expect(getTableName(new Date(2026, 0, 2))).toBe("syslog_20260102");
  expect(getTableName()).toMatch(/^syslog_\d{8}$/);
});
