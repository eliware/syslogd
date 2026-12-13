import { stat as getFileStatus } from "node:fs/promises";

export default async function validateAssetRoots(roots, stat = getFileStatus) {
  for (const root of Object.values(roots)) {
    let details;
    try {
      details = await stat(root);
    } catch (error) {
      throw new Error(`configured asset root is unavailable: ${root}`, { cause: error });
    }
    if (!details.isDirectory()) {
      throw new TypeError(`configured asset root must be a directory: ${root}`);
    }
  }
}
