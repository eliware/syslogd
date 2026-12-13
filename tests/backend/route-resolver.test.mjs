import { expect, test } from "@jest/globals";
import resolveRoute from "../../src/backend/route-resolver.mjs";

test("resolves a path from the route table", () => {
  expect(resolveRoute("/client.js")).toEqual({
    root: "build",
    file: "client.js",
    contentType: "text/javascript",
  });
});

test("resolves the application page route", () => {
  expect(resolveRoute("/")).toEqual({
    root: "public",
    file: "index.html",
    contentType: "text/html",
  });
});

test("returns no route for an unknown path", () => {
  expect(resolveRoute("/private")).toBeNull();
});
