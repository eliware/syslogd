import { test, expect } from "@jest/globals";
import build from "../../../src/backend/dashboard/filter.mjs";
test("binds filter values separately", () => {
  expect(build().sql).toBe("");
  const result = build({ severity: "2,3", q: "unsafe'", minutes: "15" });
  expect(result.sql).toContain("severity IN (?,?)");
  expect(result.sql).not.toContain("unsafe");
  expect(result.values).toEqual(["2", "3", "unsafe'", "15"]);
});
