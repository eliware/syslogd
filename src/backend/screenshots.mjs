import capturePageScreenshot from "./screenshot/browser.mjs";
import resolveScreenshotOptions from "./screenshot/options.mjs";
import createScreenshotTargetPreparer from "./screenshot/prepare-target.mjs";

export default async function captureScreenshot({ url, output, makeDirectory }) {
  const options = resolveScreenshotOptions({ url, output });
  return capturePageScreenshot({
    url: options.url,
    prepareTarget: createScreenshotTargetPreparer(options.output, makeDirectory),
  });
}
