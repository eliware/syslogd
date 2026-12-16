import registerOfflineFetchHandler from "./fetch-handler.mjs";

const cacheName = "syslogd-shell-v2";
const cachePrefix = "syslogd-shell-";
const appShell = [
  "/bootstrap.min.css",
  "/client.js",
  "/styles.css",
  "/manifest.webmanifest",
  "/icons/template.svg",
];

export default function installOfflineShell(scope) {
  scope.addEventListener("install", (event) => {
    event.waitUntil(
      scope.caches
        .open(cacheName)
        .then((cache) => cache.addAll(appShell))
        .then(() => scope.skipWaiting()),
    );
  });

  scope.addEventListener("activate", (event) => {
    event.waitUntil(
      scope.caches
        .keys()
        .then((names) =>
          Promise.all(
            names
              .filter((name) => name.startsWith(cachePrefix) && name !== cacheName)
              .map((name) => scope.caches.delete(name)),
          ),
        )
        .then(() => scope.clients.claim()),
    );
  });

  registerOfflineFetchHandler(scope, cacheName);
}
