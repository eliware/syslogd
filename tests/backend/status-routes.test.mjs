import Fastify from "fastify";
import { afterEach, expect, test } from "@jest/globals";
import registerStatusRoutes from "../../src/backend/status-routes.mjs";

let server;

afterEach(async () => {
  if (server) await server.close();
  server = undefined;
});

test("returns not ready from `/ready` until the application starts listening", async () => {
  server = Fastify({ logger: false });
  const readiness = { ready: false };
  registerStatusRoutes(server, readiness);

  const starting = await server.inject({ method: "GET", url: "/health" });
  expect(starting.statusCode).toBe(503);
  expect(starting.json()).toEqual({ status: "not ready" });

  readiness.ready = true;
  const started = await server.inject({ method: "GET", url: "/health" });
  expect(started.statusCode).toBe(200);
  expect(started.json()).toEqual({ status: "ok" });
});

test("returns not ready until the application starts listening", async () => {
  server = Fastify({ logger: false });
  const readiness = { ready: false, check: async () => readiness.ready };
  registerStatusRoutes(server, readiness);

  const starting = await server.inject({ method: "GET", url: "/ready" });
  expect(starting.statusCode).toBe(503);
  expect(starting.json()).toEqual({ status: "not ready" });

  readiness.ready = true;
  const started = await server.inject({ method: "GET", url: "/ready" });
  expect(started.statusCode).toBe(200);
  expect(started.json()).toEqual({ status: "ready" });
});
