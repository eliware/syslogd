import { expect, test } from "@jest/globals";
import filterOptions from "../../src/cli/filter-options.mjs";

test("normalizes severity names and durations", () => {
  expect(filterOptions({ severity: "INFO,unknown,0", since: "2d" })).toEqual({
    severity: "6,-1,0",
    minutes: 2880,
  });
});

test.each([{ severity: "bad" }, { since: "0m" }, { facility: "24" }, { transport: "http" }])(
  "rejects invalid filters %j",
  (values) => expect(() => filterOptions(values)).toThrow(),
);
