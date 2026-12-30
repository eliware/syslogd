import { timingSafeEqual } from "node:crypto";
import createDashboardAuth from "./auth.mjs";
import createCursorCodec from "./cursor.mjs";
import stream from "./stream.mjs";

export default function registerDashboardRoutes(
  server,
  database,
  environment = process.env,
  authFactory = createDashboardAuth,
) {
  const { decode: decodeCursor } = createCursorCodec();
  const auth = authFactory(environment);
  const streams = new Set();

  server.addHook("onRequest", async (request, reply) => {
    if (request.routeOptions.url === "/") {
      reply.header("Cache-Control", "no-store");
      if (!auth.session(request)) return reply.redirect("/auth/login");
    }
  });

  server.get("/auth/login", auth.login);
  server.get("/auth/callback", auth.callback);
  server.post("/auth/logout", auth.logout);

  function canRead(request) {
    const token = environment.SYSLOGD_API_TOKEN;
    if (!token) return auth.session(request);
    const expected = Buffer.from(token);
    const supplied = Buffer.from(/^Bearer +(.+)$/i.exec(request.headers.authorization)?.[1] ?? "");
    return (
      (expected.length === supplied.length && timingSafeEqual(expected, supplied)) ||
      auth.session(request)
    );
  }
  function authorize(request, reply, done) {
    if (!canRead(request)) return reply.code(401).send({ error: "Sign-in required." });
    reply.header("Cache-Control", "no-store");
    done();
  }

  server.get("/api/logs", { preHandler: authorize }, async (request, reply) => {
    const cursor = request.query.before ? decodeCursor(request.query.before) : null;
    if (request.query.before && !cursor) return reply.code(400).send({ error: "Invalid cursor." });
    return database.logs.history(cursor, request.query);
  });

  server.get("/api/logs/live", { preHandler: authorize }, async (request, reply) => {
    const cursor =
      decodeCursor(request.headers["last-event-id"]) ?? decodeCursor(request.query.cursor);
    if (!cursor) return reply.code(400).send({ error: "Invalid cursor." });
    return stream(database, request, reply, cursor, streams, canRead);
  });

  server.addHook("preClose", async () => {
    for (const close of streams) close();
  });
}
