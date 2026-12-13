export default function resolveScreenshotUrl(url, environment = process.env) {
  return url ?? environment.WEB_URL ?? "http://127.0.0.1:1090/";
}
