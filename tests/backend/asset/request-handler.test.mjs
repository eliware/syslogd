import { expect, jest, test } from "@jest/globals";
import createAssetRequestHandler from "../../../src/backend/asset/request-handler.mjs";

function createReply() {
  return {
    code: jest.fn().mockReturnThis(),
    type: jest.fn().mockReturnThis(),
    send: jest.fn().mockReturnThis(),
  };
}

test("resolves an asset request path without its query string", async () => {
  const handle = createAssetRequestHandler({
    publicRoot: "public",
    buildRoot: "dist",
  });
  const reply = createReply();

  await handle({ method: "GET", url: "/client.js?cache=1" }, reply);

  expect(reply.type).toHaveBeenCalledWith("text/javascript");
  expect(reply.send).toHaveBeenCalledWith(expect.any(Buffer));
});

test("returns not found for an unknown asset path", async () => {
  const handle = createAssetRequestHandler({
    publicRoot: "public",
    buildRoot: "dist",
  });
  const reply = createReply();

  await handle({ method: "GET", url: "/private" }, reply);

  expect(reply.code).toHaveBeenCalledWith(404);
  expect(reply.send).toHaveBeenCalledWith("Not found");
});
