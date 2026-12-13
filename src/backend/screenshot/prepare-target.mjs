import prepareScreenshotOutput from "./output.mjs";

export default function createScreenshotTargetPreparer(output, makeDirectory) {
  return () => prepareScreenshotOutput(output, makeDirectory);
}
