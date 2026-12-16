import { expect, jest, test } from "@jest/globals";
import registerAssetRoutes from "../../../src/backend/asset/routes.mjs";

test("registers each browser asset path with the supplied handler", () => {
  const server = { all: jest.fn() };
  const handler = jest.fn();

  registerAssetRoutes(server, handler);

  expect(server.all.mock.calls).toEqual(
    [
      "/",
      "/client.js",
      "/styles.css",
      "/bootstrap.min.css",
      "/manifest.webmanifest",
      "/service-worker.js",
      "/icons/template.svg",
      "/icons/template-maskable.svg",
      "/icons/template-192.png",
      "/icons/template-512.png",
      "/icons/template-maskable-512.png",
      "/screenshots/syslogd-desktop.png",
      "/screenshots/syslogd-mobile.png",
    ].map((path) => [path, handler]),
  );
});
