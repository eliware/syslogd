import { expect, jest, test } from "@jest/globals";
import { resolve } from "node:path";
import readRouteAsset from "../../../src/backend/asset/serving.mjs";

test.each([
  ["public", { root: "public", file: "index.html" }, "<title>"],
  ["build", { root: "build", file: "client.js" }, "Syslogd client assets loaded."],
])("reads a route asset from the %s root", async (_name, route, expectedContent) => {
  const realpath = jest.fn(async (path) => resolve(path));

  const content = await readRouteAsset(route, {
    publicRoot: "public",
    buildRoot: "dist",
    realpath,
  });
  expect(content.toString()).toContain(expectedContent);
});

test("uses the file system reader for an existing asset", async () => {
  await expect(
    readRouteAsset(
      { root: "public", file: "index.html" },
      { publicRoot: "public", buildRoot: "dist" },
    ),
  ).resolves.toBeInstanceOf(Buffer);
});

test("returns no asset when the file disappears before real path resolution", async () => {
  const error = Object.assign(new Error("missing file"), { code: "ENOENT" });
  const realpath = jest
    .fn()
    .mockResolvedValueOnce(resolve("public"))
    .mockRejectedValueOnce(error)
    .mockResolvedValueOnce(resolve("public"));

  await expect(
    readRouteAsset(
      { root: "public", file: "missing-file.html" },
      { publicRoot: "public", buildRoot: "dist", realpath },
    ),
  ).resolves.toBeNull();
});

test("returns no asset for a missing route", async () => {
  await expect(
    readRouteAsset(null, { publicRoot: "public", buildRoot: "dist" }),
  ).resolves.toBeNull();
});

test.each([[{ root: "unknown", file: "asset.txt" }], [{ root: "public" }]])(
  "rejects incomplete asset route metadata: %p",
  async (route) => {
    await expect(
      readRouteAsset(route, { publicRoot: "public", buildRoot: "dist" }),
    ).rejects.toThrow("asset route must include a configured root and file");
  },
);
