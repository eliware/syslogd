import { expect, test } from "@jest/globals";
import routes from "../../../src/backend/asset/browser-asset-routes.mjs";

test("defines browser asset route metadata", () => {
  expect(routes).toEqual({
    "/bootstrap.min.css": { root: "build", file: "bootstrap.min.css", contentType: "text/css" },
    "/client.js": { root: "build", file: "client.js", contentType: "text/javascript" },
    "/styles.css": { root: "public", file: "styles.css", contentType: "text/css" },
    "/manifest.webmanifest": {
      root: "public",
      file: "manifest.webmanifest",
      contentType: "application/manifest+json",
    },
    "/service-worker.js": {
      root: "build",
      file: "service-worker.js",
      contentType: "text/javascript",
    },
    "/icons/template.svg": {
      root: "public",
      file: "icons/template.svg",
      contentType: "image/svg+xml",
    },
    "/icons/template-maskable.svg": {
      root: "public",
      file: "icons/template-maskable.svg",
      contentType: "image/svg+xml",
    },
    "/icons/template-192.png": {
      root: "public",
      file: "icons/template-192.png",
      contentType: "image/png",
    },
    "/icons/template-512.png": {
      root: "public",
      file: "icons/template-512.png",
      contentType: "image/png",
    },
    "/icons/template-maskable-512.png": {
      root: "public",
      file: "icons/template-maskable-512.png",
      contentType: "image/png",
    },
    "/screenshots/syslogd-desktop.png": {
      root: "public",
      file: "screenshots/syslogd-desktop.png",
      contentType: "image/png",
    },
    "/screenshots/syslogd-mobile.png": {
      root: "public",
      file: "screenshots/syslogd-mobile.png",
      contentType: "image/png",
    },
  });
});
