export default function registerStatusRoutes(server, readiness) {
  server.get("/health", async (_request, reply) => {
    if (!readiness.ready) return reply.code(503).send({ status: "not ready" });
    return reply.send({ status: "ok" });
  });
  server.get("/ready", async (_request, reply) => {
    if (!(await readiness.check())) return reply.code(503).send({ status: "not ready" });
    return reply.send({ status: "ready" });
  });
}
