import browserAssetRoutes from "./asset/browser-asset-routes.mjs";
import pageRoutes from "./asset/page-routes.mjs";

export default function resolveRoute(path) {
  return pageRoutes[path] ?? browserAssetRoutes[path] ?? null;
}
