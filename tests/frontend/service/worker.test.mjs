import { expect, jest, test } from "@jest/globals";
import installOfflineShell from "../../../src/frontend/service/worker.mjs";

function createScope() {
  const listeners = new Map();
  const cacheNames = new Set(["syslogd-shell-v0", "syslogd-shell-v2", "another-app-offline-cache"]);
  const cache = {
    addAll: jest.fn().mockResolvedValue(undefined),
    put: jest.fn(),
  };
  return {
    addEventListener: (name, callback) => listeners.set(name, callback),
    listeners,
    caches: {
      open: jest.fn().mockResolvedValue(cache),
      shell: cache,
      keys: jest.fn().mockImplementation(async () => [...cacheNames]),
      delete: jest.fn().mockImplementation(async (name) => cacheNames.delete(name)),
      match: jest.fn().mockResolvedValue(undefined),
    },
    clients: { claim: jest.fn() },
    fetch: jest.fn().mockResolvedValue({ ok: true, clone: () => "copy" }),
    location: { origin: "http://localhost" },
    skipWaiting: jest.fn(),
  };
}

function createEvent() {
  return {
    waitUntil: jest.fn(),
  };
}

test("installs and activates the cached app shell", async () => {
  const scope = createScope();
  installOfflineShell(scope);
  const installEvent = createEvent();
  scope.listeners.get("install")(installEvent);
  await installEvent.waitUntil.mock.calls[0][0];
  expect(scope.caches.open).toHaveBeenCalledWith("syslogd-shell-v2");
  expect(scope.caches.shell.addAll).toHaveBeenCalledWith([
    "/bootstrap.min.css",
    "/client.js",
    "/styles.css",
    "/manifest.webmanifest",
    "/icons/template.svg",
  ]);
  expect(scope.skipWaiting).toHaveBeenCalled();

  const activateEvent = createEvent();
  scope.listeners.get("activate")(activateEvent);
  await activateEvent.waitUntil.mock.calls[0][0];
  expect(scope.caches.delete).toHaveBeenCalledWith("syslogd-shell-v0");
  await expect(scope.caches.keys()).resolves.toEqual([
    "syslogd-shell-v2",
    "another-app-offline-cache",
  ]);
  expect(scope.clients.claim).toHaveBeenCalled();
});

test("does not activate when app shell caching fails", async () => {
  const scope = createScope();
  const error = new Error("cache failed");
  scope.caches.open.mockResolvedValue({ addAll: jest.fn().mockRejectedValue(error) });
  installOfflineShell(scope);
  const installEvent = createEvent();
  scope.listeners.get("install")(installEvent);

  await expect(installEvent.waitUntil.mock.calls[0][0]).rejects.toBe(error);

  expect(scope.skipWaiting).not.toHaveBeenCalled();
});

test("registers the fetch handler with the lifecycle listeners", () => {
  const scope = createScope();
  installOfflineShell(scope);
  expect(scope.listeners.has("install")).toBe(true);
  expect(scope.listeners.has("activate")).toBe(true);
  expect(scope.listeners.get("fetch")).toEqual(expect.any(Function));
});
