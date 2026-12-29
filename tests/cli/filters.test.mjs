import { expect, test } from "@jest/globals";
import buildFilters from "../../src/cli/filters.mjs";

test("maps supplied filters and skips absent values", () => {
  const keys = { host: "hostname", search: "q" };
  expect(String(buildFilters({}, keys))).toBe("");
  expect(Object.fromEntries(buildFilters({ host: "node" }, keys, "0", 60))).toEqual({
    hostname: "node",
    severity: "0",
    minutes: "60",
  });
});
