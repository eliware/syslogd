import { beforeEach, expect, jest, test } from "@jest/globals";

const capturePageScreenshot = jest.fn();
const resolveScreenshotOptions = jest.fn();
jest.unstable_mockModule("../../src/backend/screenshot/browser.mjs", () => ({
  default: capturePageScreenshot,
}));
jest.unstable_mockModule("../../src/backend/screenshot/options.mjs", () => ({
  default: resolveScreenshotOptions,
}));
const captureScreenshot = (await import("../../src/backend/screenshots.mjs")).default;

beforeEach(() => {
  resolveScreenshotOptions.mockReset();
  capturePageScreenshot.mockReset();
});

test("coordinates the resolved URL and output preparation with browser capture", async () => {
  const input = {
    url: "http://localhost:1090/",
    output: "artifacts/home.png",
  };
  const options = { url: input.url, output: input.output };
  const captureResult = "capture complete";
  resolveScreenshotOptions.mockReturnValue(options);
  capturePageScreenshot.mockResolvedValue(captureResult);

  await expect(captureScreenshot(input)).resolves.toBe(captureResult);

  expect(resolveScreenshotOptions).toHaveBeenCalledWith(input);
  expect(capturePageScreenshot).toHaveBeenCalledWith({
    url: options.url,
    prepareTarget: expect.any(Function),
  });
});
