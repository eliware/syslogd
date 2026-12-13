import resolveAssetRealPath from "./real-path-policy.mjs";
import readAsset from "./reader.mjs";

export default async function readRouteAsset(
  route,
  { publicRoot, buildRoot, realpath, openFile, stat },
) {
  if (route === null) return Promise.resolve(null);

  const roots = { public: publicRoot, build: buildRoot };
  const root = roots[route?.root];
  if (typeof root !== "string" || typeof route.file !== "string")
    throw new TypeError("asset route must include a configured root and file");

  const assetPath = await resolveAssetRealPath(root, route.file, realpath);
  if (assetPath === null) return null;
  return readAsset(assetPath, { root, realpath, openFile, stat });
}
