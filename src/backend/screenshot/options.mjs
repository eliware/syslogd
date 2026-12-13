import resolveScreenshotUrl from "./url.mjs";
import resolveScreenshotPath from "./path.mjs";

export default function resolveScreenshotOptions({ url, output } = {}) {
  return {
    url: resolveScreenshotUrl(url),
    output: resolveScreenshotPath(output),
  };
}
