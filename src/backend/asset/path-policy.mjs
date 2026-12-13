import { isAbsolute, relative, resolve, sep } from "node:path";

export default function resolveAssetPath(root, file) {
  const assetRoot = resolve(root);
  const assetPath = resolve(assetRoot, file);
  const relativePath = relative(assetRoot, assetPath);
  if (
    relativePath === "" ||
    relativePath === ".." ||
    relativePath.startsWith(`..${sep}`) ||
    isAbsolute(relativePath)
  ) {
    throw new RangeError("asset path must stay within its configured root");
  }
  return assetPath;
}
