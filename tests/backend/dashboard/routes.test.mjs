import { EventEmitter } from "node:events";
import Fastify from "fastify";
import createDashboardAuth from "../../../src/backend/dashboard/auth.mjs";
import { expect, jest, test } from "@jest/globals";
import registerDashboardRoutes from "../../../src/backend/dashboard/routes.mjs";
import createCursorCodec from "../../../src/backend/dashboard/cursor.mjs";
const { encode } = createCursorCodec();
const cursor = encode("syslog_v2_20261216", "1");
const next = encode("syslog_v2_20261216", "2");
const third = encode("syslog_v2_20261216", "3");
function setup() {
  const hooks = new Map();
  const routes = new Map();
  const server = {
    addHook: (name, handler) => hooks.set(name, handler),
    get: (path, ...handlers) => routes.set(path, handlers),
    post: (path, handler) => routes.set(path, [handler]),
  };
  const auth = {
    session: jest.fn().mockReturnValue(true),
    login: jest.fn(),
    callback: jest.fn(),
    logout: jest.fn(),
  };
  const logs = {
    history: jest.fn().mockResolvedValue({ rows: [] }),
    after: jest.fn().mockResolvedValue([]),
    latest: jest.fn().mockResolvedValue(null),
  };
  registerDashboardRoutes(server, { logs }, {}, () => auth);
  return { hooks, routes, auth, logs };
}
test("advances filtered streams past unmatched records and returned matches", async () => {
  jest.useFakeTimers();
  const { hooks, routes, logs } = setup();
  logs.latest
    .mockResolvedValueOnce({ table: "syslog_v2_20261216", id: "2" })
    .mockResolvedValueOnce({ table: "syslog_v2_20261216", id: "3" });
  logs.after.mockResolvedValueOnce([{ cursor: next }]).mockResolvedValue([]);
  const response = reply();
  routes.get("/api/logs/live")[1](request({ cursor, q: "error" }), response);
  await jest.advanceTimersByTimeAsync(2000);
  await jest.advanceTimersByTimeAsync(2000);
  await jest.advanceTimersByTimeAsync(2000);
  expect(logs.after.mock.calls[0][0].id).toBe("1");
  expect(logs.after.mock.calls[2][0].id).toBe("3");
  await hooks.get("preClose")();
  jest.useRealTimers();
});
function reply() {
  const raw = new EventEmitter();
  raw.writeHead = jest.fn();
  raw.write = jest.fn().mockReturnValue(true);
  raw.end = jest.fn();
  const response = {
    status: 200,
    header: jest.fn().mockReturnThis(),
    hijack: jest.fn(),
    raw,
  };
  response.code = (status) => Object.assign(response, { status });
  response.send = (body) => Object.assign(response, { body });
  response.redirect = (path) => Object.assign(response, { location: path });
  return response;
}
const request = (query = {}, headers = {}) => ({ query, headers });
test("protects the page and history routes", async () => {
  const { hooks, routes, auth, logs } = setup();
  const root = reply();
  await hooks.get("onRequest")({ routeOptions: { url: "/" } }, root);
  expect(root.header).toHaveBeenCalledWith("Cache-Control", "no-store");
  auth.session.mockReturnValue(false);
  await hooks.get("onRequest")({ routeOptions: { url: "/" } }, root);
  expect(root.location).toBe("/auth/login");
  await hooks.get("onRequest")({ routeOptions: { url: "/health" } }, root);
  const [options, history] = routes.get("/api/logs");
  const guard = options.preHandler;
  const denied = reply();
  guard(request(), denied, jest.fn());
  expect(denied.status).toBe(401);
  auth.session.mockReturnValue(true);
  const done = jest.fn();
  guard(request(), reply(), done);
  expect(done).toHaveBeenCalled();
  const invalid = reply();
  await history(request({ before: "bad" }), invalid);
  expect(invalid.status).toBe(400);
  await history(request({ before: cursor }), reply());
  expect(logs.history).toHaveBeenCalledWith(
    { table: "syslog_v2_20261216", id: "1" },
    { before: cursor },
  );
  await history(request(), reply());
  expect(logs.history).toHaveBeenCalledWith(null, {});
  expect(routes.get("/auth/callback")[0]).toBe(auth.callback);
  registerDashboardRoutes({ addHook: jest.fn(), get: jest.fn(), post: jest.fn() }, { logs: {} });
});

test("streams new messages and closes on shutdown", async () => {
  jest.useFakeTimers();
  const { hooks, routes, logs } = setup();
  const live = routes.get("/api/logs/live")[1];
  const invalid = reply();
  live(request({ cursor: "bad" }), invalid);
  expect(invalid.status).toBe(400);
  const fallback = reply();
  live(request({ cursor }, { "last-event-id": "bad" }), fallback);
  expect(fallback.raw.writeHead).toHaveBeenCalledWith(200, expect.any(Object));
  fallback.raw.emit("close");
  const response = reply();
  response.raw.write.mockReturnValueOnce(false);
  const stream = live(request({ cursor }, { "last-event-id": cursor }), response);
  expect(logs.after).not.toHaveBeenCalled();
  response.raw.emit("drain");
  await stream;
  logs.after.mockResolvedValueOnce(Array(100).fill({ cursor: next, raw_line: "message" }));
  await jest.advanceTimersByTimeAsync(2000);
  expect(response.raw.write).toHaveBeenCalledWith(expect.stringContaining("message"));
  await jest.advanceTimersByTimeAsync(2000);
  expect(response.raw.write).toHaveBeenCalledWith(": heartbeat\n\n");
  await hooks.get("preClose")();
  expect(response.raw.end).toHaveBeenCalledTimes(1);
  const closing = reply();
  closing.raw.write.mockReturnValueOnce(false);
  const pending = live(request({ cursor }), closing);
  closing.raw.emit("close");
  await pending;
  expect(closing.raw.end).toHaveBeenCalledTimes(1);
  jest.useRealTimers();
});
test("waits for drain and advances each accepted event once", async () => {
  jest.useFakeTimers();
  const { hooks, routes, logs } = setup();
  const response = reply();
  let rowWrites = 0;
  let polls = 0;
  let resolveFirstRow;
  let resolveSecondRow;
  let resolveSecondPoll;
  const firstRow = new Promise((resolve) => (resolveFirstRow = resolve));
  const secondRow = new Promise((resolve) => (resolveSecondRow = resolve));
  const secondPoll = new Promise((resolve) => (resolveSecondPoll = resolve));
  logs.after.mockImplementation(async () => {
    polls += 1;
    if (polls === 1)
      return [
        { cursor: next, raw_line: "first" },
        { cursor: third, raw_line: "second" },
      ];
    resolveSecondPoll();
    return [];
  });
  response.raw.write.mockImplementation((chunk) => {
    if (chunk.startsWith("id: ")) {
      rowWrites += 1;
      if (rowWrites === 1) resolveFirstRow();
      if (rowWrites === 2) resolveSecondRow();
      return rowWrites !== 1;
    }
    return true;
  });
  routes.get("/api/logs/live")[1](request({ cursor }), response);
  jest.advanceTimersByTime(2000);
  await firstRow;
  expect(response.raw.write).toHaveBeenCalledTimes(2);
  expect(response.raw.listenerCount("drain")).toBe(1);
  response.raw.emit("drain");
  await secondRow;
  expect(response.raw.write).toHaveBeenCalledTimes(3);
  jest.advanceTimersByTime(2000);
  await secondPoll;
  expect(logs.after.mock.calls[1][0]).toEqual({ table: "syslog_v2_20261216", id: "3" });
  await hooks.get("preClose")();
  jest.useRealTimers();
});
test.each(["expired", "error", "backpressure", "closed"])(
  "closes a stream on %s",
  async (reason) => {
    jest.useFakeTimers();
    const { hooks, routes, auth, logs } = setup();
    const response = reply();
    routes.get("/api/logs/live")[1](request({ cursor }), response);
    const onClose = response.raw.listeners("close")[0];
    if (reason === "expired") auth.session.mockReturnValue(false);
    if (reason === "error") logs.after.mockRejectedValueOnce(new Error());
    if (reason === "backpressure") {
      logs.after.mockResolvedValueOnce([{ cursor: next }]);
      response.raw.write.mockReturnValue(false);
    }
    if (reason === "closed") {
      logs.after.mockImplementationOnce(async () => {
        response.raw.emit("close");
        return [];
      });
    }
    if (reason === "backpressure") {
      const waitingForDrain = new Promise((resolve) => {
        response.raw.once("newListener", (event) => {
          if (event === "drain") resolve();
        });
      });
      jest.advanceTimersByTime(2000);
      await waitingForDrain;
      response.raw.emit("close");
      expect(response.raw.listenerCount("drain")).toBe(0);
    } else {
      await jest.advanceTimersByTimeAsync(2000);
    }
    onClose?.();
    if (reason === "closed") {
      const retry = reply();
      logs.after.mockResolvedValueOnce([{ cursor: next }]);
      retry.raw.write.mockImplementation((chunk) => {
        if (!chunk.startsWith("id: ")) return true;
        retry.raw.emit("error", new Error("simulated stream failure"));
        return false;
      });
      routes.get("/api/logs/live")[1](request({ cursor }), retry);
      await jest.advanceTimersByTimeAsync(2000);
      expect(retry.raw.listenerCount("drain")).toBe(0);
    }
    expect(response.raw.end).toHaveBeenCalledTimes(1);
    await hooks.get("preClose")();
    jest.useRealTimers();
  },
);

test("enforces sign-in and sign-out through HTTP", async () => {
  const app = Fastify();
  const environment = {
    ELID_ISSUER: "https://auth.example.com",
    ELID_CLIENT_ID: "client",
    ELID_CLIENT_SECRET: "secret",
    ELID_REDIRECT_URI: "https://app.example.com/auth/callback",
    ELID_ALLOWED_SUBJECT: "user",
  };
  const client = {
    createAuthorizationRequest: async () => ({
      authorizationUrl: "https://auth.example.com/login",
      transaction: { state: "state" },
    }),
    exchangeAuthorizationCode: async () => ({ identity: { subject: "user" } }),
  };
  registerDashboardRoutes(
    app,
    { logs: { history: async () => ({ rows: [] }) } },
    environment,
    (env) => createDashboardAuth(env, () => client),
  );
  app.get("/", async () => "Dashboard");
  try {
    expect((await app.inject("/")).statusCode).toBe(302);
    expect((await app.inject("/api/logs")).statusCode).toBe(401);
    const login = await app.inject("/auth/login");
    const pending = login.headers["set-cookie"].split(";")[0];
    const callback = await app.inject({
      url: "/auth/callback?code=code&state=state",
      headers: { cookie: pending },
    });
    const session = callback.headers["set-cookie"].at(-1).split(";")[0];
    expect((await app.inject({ url: "/", headers: { cookie: session } })).body).toBe("Dashboard");
    expect((await app.inject({ url: "/api/logs", headers: { cookie: session } })).statusCode).toBe(
      200,
    );
    const logout = await app.inject({
      method: "POST",
      url: "/auth/logout",
      headers: { cookie: session, origin: "https://app.example.com" },
    });
    expect(logout.statusCode).toBe(302);
    expect((await app.inject({ url: "/api/logs", headers: { cookie: session } })).statusCode).toBe(
      401,
    );
  } finally {
    await app.close();
  }
});

test("limits authorization access to log APIs", async () => {
  const app = Fastify();
  registerDashboardRoutes(
    app,
    { logs: { history: async () => ({ rows: [] }) } },
    { SYSLOGD_API_TOKEN: "sample" },
  );
  app.get("/", async () => "private");
  try {
    const headers = { authorization: "Bearer sample" };
    for (const authorization of ["Bearer wrong!", "sample", "Bearer x"]) {
      expect((await app.inject({ url: "/api/logs", headers: { authorization } })).statusCode).toBe(
        401,
      );
    }
    expect((await app.inject({ url: "/", headers })).statusCode).toBe(302);
    expect((await app.inject({ url: "/api/logs", headers })).statusCode).toBe(200);
    expect((await app.inject({ url: "/api/logs/live", headers })).statusCode).toBe(400);
  } finally {
    await app.close();
  }
});
