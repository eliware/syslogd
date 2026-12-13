import { expect, test } from "@jest/globals";
import resolveScreenshotPath from "../../../src/backend/screenshot/path.mjs";

test.each([
  ["explicit path", "custom/page.png", { SCREENSHOT_PATH: "output/page.png" }, "custom/page.png"],
  ["environment path", undefined, { SCREENSHOT_PATH: "output/page.png" }, "output/page.png"],
  ["default path", undefined, {}, "artifacts/home.png"],
])("resolves the %s", (_name, output, environment, expected) => {
  expect(resolveScreenshotPath(output, environment)).toBe(expected);
});

test("uses the process environment by default", () => {
  const originalOutput = process.env.SCREENSHOT_PATH;
  process.env.SCREENSHOT_PATH = "runtime/page.png";

  try {
    expect(resolveScreenshotPath()).toBe("runtime/page.png");
  } finally {
    if (originalOutput === undefined) delete process.env.SCREENSHOT_PATH;
    else process.env.SCREENSHOT_PATH = originalOutput;
  }
});
