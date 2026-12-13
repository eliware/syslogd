import { expect, jest, test } from "@jest/globals";
import readAsset from "../../../src/backend/asset/reader.mjs";

function createFileHandle({ dev = 1n, ino = 2n, content = Buffer.from("asset") } = {}) {
  return {
    stat: jest.fn().mockResolvedValue({ dev, ino }),
    readFile: jest.fn().mockResolvedValue(content),
    close: jest.fn().mockResolvedValue(undefined),
  };
}

test("reads an open file after checking its canonical path and identity", async () => {
  const content = Buffer.from("asset");
  const handle = createFileHandle({ content });
  const openFile = jest.fn().mockResolvedValue(handle);
  const realpath = jest.fn(async (path) => path);
  const stat = jest.fn().mockResolvedValue({ dev: 1n, ino: 2n });

  await expect(
    readAsset("C:/assets/index.html", {
      root: "C:/assets",
      openFile,
      realpath,
      stat,
    }),
  ).resolves.toBe(content);

  expect(openFile).toHaveBeenCalledWith("C:/assets/index.html", "r");
  expect(handle.readFile).toHaveBeenCalledTimes(1);
  expect(handle.close).toHaveBeenCalledTimes(1);
});

test("uses the default file system dependencies", async () => {
  await expect(readAsset("C:/assets/missing-default-dependency.txt")).resolves.toBeNull();
});

test("rejects an open file that resolves outside its configured root", async () => {
  const handle = createFileHandle();
  const realpath = jest
    .fn()
    .mockResolvedValueOnce("C:/assets")
    .mockResolvedValueOnce("C:/private/secret.txt");

  await expect(
    readAsset("C:/assets/index.html", {
      root: "C:/assets",
      openFile: jest.fn().mockResolvedValue(handle),
      realpath,
      stat: jest.fn(),
    }),
  ).rejects.toThrow("asset path must stay within its configured root");

  expect(handle.readFile).not.toHaveBeenCalled();
  expect(handle.close).toHaveBeenCalledTimes(1);
});

test("rejects a file that changes after the handle opens", async () => {
  const handle = createFileHandle();

  await expect(
    readAsset("C:/assets/index.html", {
      root: "C:/assets",
      openFile: jest.fn().mockResolvedValue(handle),
      realpath: jest.fn(async (path) => path),
      stat: jest.fn().mockResolvedValue({ dev: 1n, ino: 3n }),
    }),
  ).rejects.toThrow("asset changed while it was being opened");

  expect(handle.readFile).not.toHaveBeenCalled();
  expect(handle.close).toHaveBeenCalledTimes(1);
});

test.each(["ENOENT", "ENOTDIR", "EISDIR"])("returns no asset for %s", async (code) => {
  const error = Object.assign(new Error("missing asset"), { code });

  await expect(
    readAsset("C:/assets/missing.txt", { openFile: jest.fn().mockRejectedValue(error) }),
  ).resolves.toBeNull();
});

test("propagates file system errors other than missing assets", async () => {
  const error = Object.assign(new Error("permission denied"), { code: "EACCES" });

  await expect(
    readAsset("C:/assets/index.html", { openFile: jest.fn().mockRejectedValue(error) }),
  ).rejects.toBe(error);
});
