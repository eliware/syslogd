import { timingSafeEqual } from "node:crypto";
import createDashboardAuth from "./auth.mjs";
import createCursorCodec from "./cursor.mjs";
import buildFilter from "./filter.mjs";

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

  function waitForDrain(response, isClosed) {
    return new Promise((resolve) => {
      function done() {
        response.off("drain", done);
        response.off("close", done);
        response.off("error", done);
        resolve();
      }
      response.once("drain", done);
      response.once("close", done);
      response.once("error", done);
      if (isClosed()) done();
    });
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
    reply.hijack();
    const response = reply.raw;
    response.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    let current = cursor;
    const filtered = Boolean(buildFilter(request.query).sql);
    let timer;
    let closed = false;

    function close() {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      streams.delete(close);
      response.off("close", onClose);
      response.off("error", onError);
      response.end();
    }

    function onClose() {
      close();
    }

    function onError() {
      close();
    }

    async function poll() {
      if (!canRead(request)) return close();
      try {
        const watermark = filtered ? await database.logs.latest(current) : null;
        const rows = await database.logs.after(current, request.query);
        if (closed) return;
        for (const row of rows) {
          const ready = response.write(`id: ${row.cursor}\ndata: ${JSON.stringify(row)}\n\n`);
          current = decodeCursor(row.cursor);
          if (!ready) {
            await waitForDrain(response, () => closed);
            if (closed) return;
          }
        }
        if (
          rows.length < 100 &&
          watermark &&
          (watermark.table > current.table ||
            (watermark.table === current.table && BigInt(watermark.id) > BigInt(current.id)))
        ) {
          current = watermark;
        }
        if (!rows.length) response.write(": heartbeat\n\n");
        timer = setTimeout(poll, rows.length === 100 ? 0 : 2000);
      } catch {
        close();
      }
    }

    streams.add(close);
    response.on("close", onClose);
    response.on("error", onError);
    if (!response.write(": connected\n\n")) {
      await waitForDrain(response, () => closed);
      if (closed) return;
    }
    timer = setTimeout(poll, 2000);
  });

  server.addHook("preClose", async () => {
    for (const close of streams) close();
  });
}
