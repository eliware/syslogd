import Fastify from "fastify";
import { afterEach, expect, test } from "@jest/globals";
import registerNotFoundHandler from "../../src/backend/not-found.mjs";

let server;

afterEach(async () => {
  if (server) await server.close();
  server = undefined;
});

test("returns a plain not found response for an unknown route", async () => {
  server = Fastify({ logger: false });
  registerNotFoundHandler(server);

  const response = await server.inject({ method: "GET", url: "/private" });

  expect(response.statusCode).toBe(404);
  expect(response.headers["content-type"]).toContain("text/plain");
  expect(response.body).toBe("Not found");
});
