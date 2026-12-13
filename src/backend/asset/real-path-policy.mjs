import { realpath as resolveRealPath } from "node:fs/promises";
import { lstat as getLinkStatus } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import resolveAssetPath from "./path-policy.mjs";

function isMissingPath(error) {
  return error?.code === "ENOENT" || error?.code === "ENOTDIR";
}

function isWithinRoot(root, candidate) {
  const relativePath = relative(root, candidate);
  return (
    relativePath === "" ||
    (relativePath !== ".." && !relativePath.startsWith(`..${sep}`) && !isAbsolute(relativePath))
  );
}

async function inspectMissingPath(assetPath, root, realpath, lstat) {
  let candidate = assetPath;
  while (isWithinRoot(root, candidate)) {
    try {
      const realCandidate = await realpath(candidate);
      if (!isWithinRoot(root, realCandidate)) {
        throw new RangeError("asset path must stay within its configured root");
      }
      return;
    } catch (error) {
      if (!isMissingPath(error)) throw error;
    }

    try {
      const details = await lstat(candidate);
      if (details.isSymbolicLink()) {
        throw new RangeError("asset path contains a dangling symbolic link");
      }
    } catch (error) {
      if (!isMissingPath(error)) throw error;
    }

    if (candidate === root) return;
    candidate = dirname(candidate);
  }
}

export default async function resolveAssetRealPath(
  root,
  file,
  realpath = resolveRealPath,
  lstat = getLinkStatus,
) {
  resolveAssetPath(root, file);
  let realRoot;
  try {
    realRoot = await realpath(root);
  } catch (error) {
    if (isMissingPath(error)) return null;
    throw new Error(`configured asset root is unavailable: ${root}`, { cause: error });
  }

  const canonicalRoot = resolve(realRoot);
  const assetPath = resolveAssetPath(canonicalRoot, file);
  let realAssetPath;
  try {
    realAssetPath = await realpath(assetPath);
  } catch (error) {
    if (isMissingPath(error)) {
      await inspectMissingPath(assetPath, canonicalRoot, realpath, lstat);
      return null;
    }
    throw error;
  }

  const canonicalAssetPath = resolve(realAssetPath);
  if (!isWithinRoot(canonicalRoot, canonicalAssetPath) || canonicalAssetPath === canonicalRoot) {
    throw new RangeError("asset path must stay within its configured root");
  }

  return canonicalAssetPath;
}
