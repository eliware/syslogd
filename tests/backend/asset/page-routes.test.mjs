import { expect, test } from "@jest/globals";
import routes from "../../../src/backend/asset/page-routes.mjs";

test("defines the application page route", () => {
  expect(routes).toEqual({
    "/": { root: "public", file: "index.html", contentType: "text/html" },
  });
});
