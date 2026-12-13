import { expect, test } from "@jest/globals";
import resolveScreenshotUrl from "../../../src/backend/screenshot/url.mjs";

test.each([
  [
    "explicit URL",
    "http://localhost:5000/",
    { WEB_URL: "http://localhost:4000/" },
    "http://localhost:5000/",
  ],
  ["environment URL", undefined, { WEB_URL: "http://localhost:4000/" }, "http://localhost:4000/"],
  ["default URL", undefined, {}, "http://127.0.0.1:1090/"],
])("resolves the %s", (_name, url, environment, expected) => {
  expect(resolveScreenshotUrl(url, environment)).toBe(expected);
});

test("uses the process environment by default", () => {
  const originalUrl = process.env.WEB_URL;
  process.env.WEB_URL = "http://localhost:6000/";

  try {
    expect(resolveScreenshotUrl()).toBe("http://localhost:6000/");
  } finally {
    if (originalUrl === undefined) delete process.env.WEB_URL;
    else process.env.WEB_URL = originalUrl;
  }
});
