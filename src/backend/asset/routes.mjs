const routes = [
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
];

export default function registerAssetRoutes(server, handler) {
  for (const route of routes) server.all(route, handler);
}
