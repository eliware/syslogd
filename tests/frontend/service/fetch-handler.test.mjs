import { expect, jest, test } from "@jest/globals";
import registerOfflineFetchHandler from "../../../src/frontend/service/fetch-handler.mjs";

function createScope() {
  const listeners = new Map();
  const cache = { match: jest.fn().mockResolvedValue(undefined), put: jest.fn() };
  return {
    addEventListener: (name, callback) => listeners.set(name, callback),
    listeners,
    caches: {
      open: jest.fn().mockResolvedValue(cache),
      cache,
    },
    fetch: jest.fn().mockResolvedValue({ ok: true, clone: () => "copy" }),
    location: { origin: "http://localhost" },
  };
}

function createEvent(method, url) {
  return {
    request: { method, url },
    respondWith: jest.fn(),
  };
}

function registerHandler(scope) {
  registerOfflineFetchHandler(scope, "syslogd-shell-v1");
  return scope.listeners.get("fetch");
}

test.each([
  ["POST", "http://localhost/page"],
  ["GET", "https://example.com/page"],
  ["GET", "http://localhost/api/example"],
  ["GET", "http://localhost/health"],
  ["GET", "http://localhost/"],
  ["GET", "http://localhost/ready"],
  ["GET", "http://localhost/private"],
  ["GET", "http://localhost/icons/unknown.svg"],
])("does not intercept %s %s", (method, url) => {
  const scope = createScope();
  const event = createEvent(method, url);

  registerHandler(scope)(event);

  expect(event.respondWith).not.toHaveBeenCalled();
});

test("serves a cached app asset", async () => {
  const scope = createScope();
  scope.caches.cache.match.mockResolvedValue("cached page");
  const event = createEvent("GET", "http://localhost/styles.css");

  registerHandler(scope)(event);

  await expect(event.respondWith.mock.calls[0][0]).resolves.toBe("cached page");
  expect(scope.fetch).not.toHaveBeenCalled();
});

test("returns HTTP 503 when a known asset is unavailable offline", async () => {
  const scope = createScope();
  scope.fetch.mockRejectedValue(new TypeError("network unavailable"));
  const event = createEvent("GET", "http://localhost/styles.css");

  registerHandler(scope)(event);

  const response = await event.respondWith.mock.calls[0][0];
  expect(response).toBeInstanceOf(Response);
  expect(response.status).toBe(503);
});

test("stores an uncached screenshot before returning its response", async () => {
  const scope = createScope();
  let finishCacheWrite;
  const cacheWrite = new Promise((resolve) => {
    finishCacheWrite = resolve;
  });
  let signalCacheWrite;
  const cacheWriteStarted = new Promise((resolve) => {
    signalCacheWrite = resolve;
  });
  const cache = {
    put: jest.fn(() => {
      signalCacheWrite();
      return cacheWrite;
    }),
  };
  const response = { ok: true, clone: () => "copy" };
  scope.caches.open.mockResolvedValue(cache);
  scope.fetch.mockResolvedValue(response);
  const event = createEvent("GET", "http://localhost/screenshots/syslogd-desktop.png");

  registerHandler(scope)(event);

  const result = event.respondWith.mock.calls[0][0];
  let responseReturned = false;
  result.then(() => {
    responseReturned = true;
  });
  await cacheWriteStarted;
  expect(cache.put).toHaveBeenCalledWith(event.request, "copy");
  expect(scope.caches.open).toHaveBeenCalledWith("syslogd-shell-v1");
  expect(responseReturned).toBe(false);
  finishCacheWrite();
  await expect(result).resolves.toBe(response);
  expect(scope.fetch).toHaveBeenCalledWith(event.request);
});

test("returns an online screenshot when caching fails", async () => {
  const scope = createScope();
  const response = { ok: true, clone: () => "copy" };
  scope.caches.open.mockResolvedValue({
    put: jest.fn().mockRejectedValue(new Error("cache failed")),
  });
  scope.fetch.mockResolvedValue(response);
  const event = createEvent("GET", "http://localhost/screenshots/syslogd-desktop.png");

  registerHandler(scope)(event);

  await expect(event.respondWith.mock.calls[0][0]).resolves.toBe(response);
});

test("fetches a failed response without caching it", async () => {
  const scope = createScope();
  scope.fetch.mockResolvedValue({ ok: false });
  const event = createEvent("GET", "http://localhost/styles.css");

  registerHandler(scope)(event);

  await expect(event.respondWith.mock.calls[0][0]).resolves.toEqual({ ok: false });
  expect(scope.caches.cache.put).not.toHaveBeenCalled();
});
