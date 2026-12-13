import { expect, jest, test } from "@jest/globals";

const resolveScreenshotUrl = jest.fn(() => "http://127.0.0.1:1090/");
const resolveScreenshotPath = jest.fn(() => "artifacts/home.png");
jest.unstable_mockModule("../../../src/backend/screenshot/url.mjs", () => ({
  default: resolveScreenshotUrl,
}));
jest.unstable_mockModule("../../../src/backend/screenshot/path.mjs", () => ({
  default: resolveScreenshotPath,
}));
const resolveScreenshotOptions = (await import("../../../src/backend/screenshot/options.mjs"))
  .default;

test("combines the resolved screenshot URL and output path", () => {
  expect(resolveScreenshotOptions()).toEqual({
    url: "http://127.0.0.1:1090/",
    output: "artifacts/home.png",
  });
  expect(resolveScreenshotUrl).toHaveBeenCalledWith(undefined);
  expect(resolveScreenshotPath).toHaveBeenCalledWith(undefined);
});
