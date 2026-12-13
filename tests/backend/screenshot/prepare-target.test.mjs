import { expect, jest, test } from "@jest/globals";

const prepareScreenshotOutput = jest.fn();
jest.unstable_mockModule("../../../src/backend/screenshot/output.mjs", () => ({
  default: prepareScreenshotOutput,
}));
const createScreenshotTargetPreparer = (
  await import("../../../src/backend/screenshot/prepare-target.mjs")
).default;

test("prepares the configured screenshot output when capture requests a target", async () => {
  prepareScreenshotOutput.mockResolvedValue("artifacts/home.png");
  const makeDirectory = jest.fn();
  const prepareTarget = createScreenshotTargetPreparer("artifacts/home.png", makeDirectory);

  await expect(prepareTarget()).resolves.toBe("artifacts/home.png");

  expect(prepareScreenshotOutput).toHaveBeenCalledWith("artifacts/home.png", makeDirectory);
});
