export default function cacheScreenshotResponse(scope, request, response, cacheName) {
  const copy = response.clone();
  return scope.caches
    .open(cacheName)
    .then((cache) => cache.put(request, copy))
    .then(
      () => response,
      () => response,
    );
}
