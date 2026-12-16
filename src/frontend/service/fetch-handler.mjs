import cacheScreenshotResponse from "./screenshot-cache.mjs";

const cacheablePaths = new Set([
  "/bootstrap.min.css",
  "/client.js",
  "/styles.css",
  "/manifest.webmanifest",
  "/service-worker.js",
  "/icons/template.svg",
  "/screenshots/syslogd-desktop.png",
  "/screenshots/syslogd-mobile.png",
]);

export default function registerOfflineFetchHandler(scope, cacheName) {
  scope.addEventListener("fetch", (event) => {
    const requestUrl = new URL(event.request.url);
    if (event.request.method !== "GET" || requestUrl.origin !== scope.location.origin) return;
    if (!cacheablePaths.has(requestUrl.pathname)) return;

    event.respondWith(
      scope.caches
        .open(cacheName)
        .then((cache) => cache.match(event.request))
        .catch(() => undefined)
        .then((cached) => {
          if (cached) return cached;
          return scope.fetch(event.request).then((response) => {
            if (response.ok && requestUrl.pathname.startsWith("/screenshots/")) {
              return cacheScreenshotResponse(scope, event.request, response, cacheName);
            }
            return response;
          });
        })
        .catch(() => new Response(null, { status: 503 })),
    );
  });
}
