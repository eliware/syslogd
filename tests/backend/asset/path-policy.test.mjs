import { expect, test } from "@jest/globals";
import { resolve } from "node:path";
import resolveAssetPath from "../../../src/backend/asset/path-policy.mjs";

test("resolves a file inside its asset root", () => {
  expect(resolveAssetPath("public", "index.html")).toBe(resolve("public", "index.html"));
});

test.each(["", "../../private/secret.txt"])("rejects the path %p", (file) => {
  expect(() => resolveAssetPath("public", file)).toThrow(
    "asset path must stay within its configured root",
  );
});
