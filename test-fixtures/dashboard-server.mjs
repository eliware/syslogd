import getRelay from "../src/backend/dashboard/relay.mjs";
import ingest from "../src/backend/syslog/ingest.mjs";
import Fastify from "fastify";
import { resolve } from "node:path";
import registerDashboardRoutes from "../src/backend/dashboard/routes.mjs";
import registerWebRoutes from "../src/backend/http.mjs";
import createCursorCodec from "../src/backend/dashboard/cursor.mjs";

export default async function startDashboardFixture() {
  const { encode } = createCursorCodec();
  const table = "syslog_v2_20261216";

  function message(id) {
    const row = {
      id: String(id),
      cursor: encode(table, id),
      received_at: new Date(Date.UTC(2026, 11, 16, 12, 0, id)).toISOString(),
      transport: id % 2 ? "udp" : "tcp",
      remote_address: id % 2 ? "192.0.2.10" : "192.0.2.20",
      raw_line: [
        '<134>1 2026-12-16T12:00:00Z gateway-01 web - - - {"path":"/health","status":200}',
        "<28>1 2026-12-16T12:00:00Z switch-01 network - - - Interface link up",
        "<131>1 2026-12-16T12:00:00Z database-01 mariadb - - - Connection refused",
        "<30>1 2026-12-16T12:00:00Z host-02 systemd - - - Service started",
      ][id % 4].replace(
        "2026-12-16T12:00:00Z",
        new Date(Date.UTC(2026, 11, 16, 12, 0, id)).toISOString(),
      ),
    };
    const [severity, facility, event_time, hostname, application, pid, msgid, structured, message] =
      ingest(row.raw_line).parsed;
    return {
      ...row,
      severity,
      facility,
      event_time,
      hostname,
      application,
      pid,
      msgid,
      structured,
      message,
    };
  }
  const logs = {
    history: async (cursor) =>
      cursor
        ? { rows: Array.from({ length: 100 }, (_, i) => message(i + 1)), previous: null }
        : {
            rows: Array.from({ length: 100 }, (_, i) => message(i + 101)),
            previous: encode(table, 101),
            live: encode(table, 200),
          },
    after: async () => [],
  };
  const server = Fastify();
  const noop = async () => {};
  const database = { logs };
  registerDashboardRoutes(server, database, {}, () => ({
    session: () => true,
    login: noop,
    callback: noop,
    logout: noop,
  }));
  registerWebRoutes(server, { publicRoot: resolve("public"), buildRoot: resolve("dist") });
  const url = await server.listen({ host: "127.0.0.1", port: 0 });
  return {
    url,
    close: () => server.close(),
    send: (id) => {
      const row = message(id);
      const relay = getRelay(database);

      relay.publish({
        id: row.id,
        received: Date.parse(row.received_at),
        table,
        transport: row.transport,
        address: row.remote_address,
        ...ingest(row.raw_line),
      });
    },
  };
}
