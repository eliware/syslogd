export default function resolveScreenshotPath(output, environment = process.env) {
  return output ?? environment.SCREENSHOT_PATH ?? "artifacts/home.png";
}
