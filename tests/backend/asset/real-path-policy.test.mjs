import { expect, jest, test } from "@jest/globals";
import { resolve } from "node:path";
import resolveAssetRealPath from "../../../src/backend/asset/real-path-policy.mjs";

test("returns the canonical path for an asset inside its root", async () => {
  const root = resolve("public");
  const asset = resolve(root, "index.html");
  const realpath = jest.fn(async (path) => path);

  await expect(resolveAssetRealPath(root, "index.html", realpath)).resolves.toBe(asset);
  expect(realpath).toHaveBeenNthCalledWith(1, root);
  expect(realpath).toHaveBeenNthCalledWith(2, asset);
});

test("resolves an asset under the canonical target of a configured root link", async () => {
  const configuredRoot = resolve("public");
  const canonicalRoot = resolve("C:/shared/public");
  const canonicalAsset = resolve(canonicalRoot, "index.html");
  const realpath = jest
    .fn()
    .mockResolvedValueOnce(canonicalRoot)
    .mockResolvedValueOnce(canonicalAsset);

  await expect(resolveAssetRealPath(configuredRoot, "index.html", realpath)).resolves.toBe(
    canonicalAsset,
  );
  expect(realpath).toHaveBeenNthCalledWith(1, configuredRoot);
  expect(realpath).toHaveBeenNthCalledWith(2, canonicalAsset);
});

test("rejects an asset path that resolves outside its root", async () => {
  const realpath = jest
    .fn()
    .mockResolvedValueOnce("C:/assets")
    .mockResolvedValueOnce("C:/private/secret.txt");

  await expect(resolveAssetRealPath("C:/assets", "secret.txt", realpath)).rejects.toThrow(
    "asset path must stay within its configured root",
  );
});

test("rejects a path that resolves to the asset root", async () => {
  const realpath = jest.fn().mockResolvedValue("C:/assets");

  await expect(resolveAssetRealPath("C:/assets", "directory-link", realpath)).rejects.toThrow(
    "asset path must stay within its configured root",
  );
});

test("returns no path when the asset does not exist", async () => {
  const missing = Object.assign(new Error("missing"), { code: "ENOENT" });
  const realpath = jest
    .fn()
    .mockResolvedValueOnce("C:/assets")
    .mockRejectedValueOnce(missing)
    .mockRejectedValueOnce(missing)
    .mockResolvedValueOnce("C:/assets");
  const lstat = jest.fn().mockRejectedValue(missing);

  await expect(
    resolveAssetRealPath("C:/assets", "missing.txt", realpath, lstat),
  ).resolves.toBeNull();
});

test("rejects a dangling symbolic link", async () => {
  const missing = Object.assign(new Error("missing link target"), { code: "ENOENT" });
  const realpath = jest
    .fn()
    .mockResolvedValueOnce("C:/assets")
    .mockRejectedValueOnce(missing)
    .mockRejectedValueOnce(missing);
  const lstat = jest.fn().mockResolvedValue({ isSymbolicLink: () => true });

  await expect(resolveAssetRealPath("C:/assets", "dangling-link", realpath, lstat)).rejects.toThrow(
    "asset path contains a dangling symbolic link",
  );
});

test("rejects a symbolic ancestor that resolves outside the root", async () => {
  const missing = Object.assign(new Error("missing"), { code: "ENOENT" });
  const realpath = jest
    .fn()
    .mockResolvedValueOnce("C:/assets")
    .mockRejectedValueOnce(missing)
    .mockRejectedValueOnce(missing)
    .mockResolvedValueOnce("C:/private");
  const lstat = jest.fn().mockRejectedValue(missing);

  await expect(
    resolveAssetRealPath("C:/assets", "link/secret.txt", realpath, lstat),
  ).rejects.toThrow("asset path must stay within its configured root");
});

test("rejects a symbolic component below another symbolic component", async () => {
  const missing = Object.assign(new Error("missing"), { code: "ENOENT" });
  const realpath = jest
    .fn()
    .mockResolvedValueOnce("C:/assets")
    .mockRejectedValueOnce(missing)
    .mockRejectedValueOnce(missing)
    .mockResolvedValueOnce("C:/private/subdir");
  const lstat = jest.fn().mockRejectedValue(missing);

  await expect(
    resolveAssetRealPath("C:/assets", "link/subdir/secret.txt", realpath, lstat),
  ).rejects.toThrow("asset path must stay within its configured root");
});

test("returns no path below an existing in-root symbolic directory", async () => {
  const missing = Object.assign(new Error("missing"), { code: "ENOENT" });
  const realpath = jest
    .fn()
    .mockResolvedValueOnce("C:/assets")
    .mockRejectedValueOnce(missing)
    .mockRejectedValueOnce(missing)
    .mockResolvedValueOnce("C:/assets/real-folder");
  const lstat = jest.fn().mockRejectedValue(missing);

  await expect(
    resolveAssetRealPath("C:/assets", "folder/missing.txt", realpath, lstat),
  ).resolves.toBeNull();
});

test("returns no path below an existing directory", async () => {
  const missing = Object.assign(new Error("missing"), { code: "ENOENT" });
  const realpath = jest
    .fn()
    .mockResolvedValueOnce("C:/assets")
    .mockRejectedValueOnce(missing)
    .mockRejectedValueOnce(missing)
    .mockResolvedValueOnce("C:/assets/folder");
  const lstat = jest.fn().mockRejectedValue(missing);

  await expect(
    resolveAssetRealPath("C:/assets", "folder/missing.txt", realpath, lstat),
  ).resolves.toBeNull();
});

test("returns no path below an existing non-symbolic component", async () => {
  const missing = Object.assign(new Error("missing"), { code: "ENOENT" });
  const realpath = jest
    .fn()
    .mockResolvedValueOnce("C:/assets")
    .mockRejectedValueOnce(missing)
    .mockRejectedValueOnce(missing)
    .mockResolvedValueOnce("C:/assets/folder");
  const lstat = jest.fn().mockResolvedValue({ isSymbolicLink: () => false });

  await expect(
    resolveAssetRealPath("C:/assets", "folder/missing.txt", realpath, lstat),
  ).resolves.toBeNull();
});

test("returns no path when the configured root disappears during lookup", async () => {
  const missing = Object.assign(new Error("missing"), { code: "ENOENT" });
  const realpath = jest
    .fn()
    .mockResolvedValueOnce("C:/assets")
    .mockRejectedValueOnce(missing)
    .mockRejectedValueOnce(missing)
    .mockRejectedValueOnce(missing);
  const lstat = jest.fn().mockRejectedValue(missing);

  await expect(
    resolveAssetRealPath("C:/assets", "missing.txt", realpath, lstat),
  ).resolves.toBeNull();
});

test("propagates errors while checking a missing path", async () => {
  const missing = Object.assign(new Error("missing"), { code: "ENOENT" });
  const denied = Object.assign(new Error("access denied"), { code: "EACCES" });
  const realpath = jest
    .fn()
    .mockResolvedValueOnce("C:/assets")
    .mockRejectedValueOnce(missing)
    .mockRejectedValueOnce(missing);
  const lstat = jest.fn().mockRejectedValue(denied);

  await expect(resolveAssetRealPath("C:/assets", "private.txt", realpath, lstat)).rejects.toBe(
    denied,
  );
});

test("rethrows file system errors other than missing paths", async () => {
  const error = Object.assign(new Error("access denied"), { code: "EACCES" });
  const realpath = jest.fn().mockResolvedValueOnce("C:/assets").mockRejectedValueOnce(error);

  await expect(resolveAssetRealPath("C:/assets", "private.txt", realpath)).rejects.toBe(error);
});

test("returns no path when the configured root disappears after startup", async () => {
  const cause = Object.assign(new Error("missing root"), { code: "ENOENT" });
  const realpath = jest.fn().mockRejectedValue(cause);

  await expect(resolveAssetRealPath("missing-root", "index.html", realpath)).resolves.toBeNull();
});

test("wraps errors other than missing roots", async () => {
  const cause = Object.assign(new Error("access denied"), { code: "EACCES" });
  const realpath = jest.fn().mockRejectedValue(cause);

  await expect(resolveAssetRealPath("private-root", "index.html", realpath)).rejects.toMatchObject({
    message: "configured asset root is unavailable: private-root",
    cause,
  });
});
