import { expect, test } from "@jest/globals";
import useColor from "../../src/cli/color-policy.mjs";

test("uses color only on terminals without NO_COLOR", () => {
  expect(useColor(true, {})).toBe(true);
  expect(useColor(true, { NO_COLOR: "" })).toBe(false);
  expect(useColor(undefined, {})).toBe(false);
});
