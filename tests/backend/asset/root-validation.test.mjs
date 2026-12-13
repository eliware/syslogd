import { expect, jest, test } from "@jest/globals";
import { resolve } from "node:path";
import validateAssetRoots from "../../../src/backend/asset/root-validation.mjs";

test("accepts configured asset directories", async () => {
  const stat = jest.fn().mockResolvedValue({ isDirectory: () => true });

  await expect(
    validateAssetRoots({ publicRoot: "public", buildRoot: "dist" }, stat),
  ).resolves.toBeUndefined();

  expect(stat).toHaveBeenNthCalledWith(1, "public");
  expect(stat).toHaveBeenNthCalledWith(2, "dist");
});

test("uses the file system status reader by default", async () => {
  await expect(validateAssetRoots({ publicRoot: resolve("public") })).resolves.toBeUndefined();
});

test("rejects an unavailable asset root", async () => {
  const error = Object.assign(new Error("missing"), { code: "ENOENT" });
  const stat = jest.fn().mockRejectedValue(error);

  await expect(validateAssetRoots({ publicRoot: "public" }, stat)).rejects.toMatchObject({
    message: "configured asset root is unavailable: public",
    cause: error,
  });
});

test("rejects a configured asset root that is a file", async () => {
  const stat = jest.fn().mockResolvedValue({ isDirectory: () => false });

  await expect(validateAssetRoots({ publicRoot: "public" }, stat)).rejects.toThrow(
    "configured asset root must be a directory: public",
  );
});
