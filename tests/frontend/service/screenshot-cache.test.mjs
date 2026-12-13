import { expect, jest, test } from "@jest/globals";
import cacheScreenshotResponse from "../../../src/frontend/service/screenshot-cache.mjs";

test("stores a response copy and returns the original response", async () => {
  const copy = { body: "copy" };
  const response = { clone: jest.fn(() => copy) };
  const request = { url: "http://localhost/screenshots/preview.png" };
  const cache = { put: jest.fn().mockResolvedValue(undefined) };
  const scope = { caches: { open: jest.fn().mockResolvedValue(cache) } };

  await expect(cacheScreenshotResponse(scope, request, response, "shell-v1")).resolves.toBe(
    response,
  );

  expect(response.clone).toHaveBeenCalledTimes(1);
  expect(scope.caches.open).toHaveBeenCalledWith("shell-v1");
  expect(cache.put).toHaveBeenCalledWith(request, copy);
});

test("returns the online response when the cache write fails", async () => {
  const response = { clone: () => "copy" };
  const scope = {
    caches: {
      open: jest.fn().mockResolvedValue({ put: jest.fn().mockRejectedValue(new Error("offline")) }),
    },
  };

  await expect(cacheScreenshotResponse(scope, {}, response, "shell-v1")).resolves.toBe(response);
});
