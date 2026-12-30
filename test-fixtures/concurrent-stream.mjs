import { expect, jest } from "@jest/globals";
import createLogReader from "../src/backend/dashboard/log-reader.mjs";
import { EventEmitter } from "node:events";
import getRelay from "../src/backend/dashboard/relay.mjs";
import registerRoutes from "../src/backend/dashboard/routes.mjs";

export default async function concurrentStream(scenario) {
  const day = "syslog_v2_20261229";
  const tomorrow = "syslog_v2_20261230";
  const tables = new Map([[day, [false]]]);
  const starts = [];
  let insert = scenario === "empty history";
  const pool = {
    async query(sql) {
      if (sql.includes("information_schema")) return [[...tables.keys()].map((name) => ({ name }))];
      const [table_name, rows] = [...tables].at(-1);
      return [[{ table_name, id: String(rows.length) }]];
    },
    async execute(sql, [id, term]) {
      const table = sql.split("`")[1];
      const forward = sql.includes("id >");
      if (forward) starts.push([table, Number(id)]);
      expect(term).toBe("error");
      const matches = tables
        .get(table)
        .flatMap((match, i) =>
          match && (forward ? i + 1 > Number(id) : i + 1 < Number(id))
            ? [{ id: String(i + 1) }]
            : [],
        );
      if (insert) {
        insert = false;
        if (scenario === "daily rollover") tables.set(tomorrow, [true]);
        else tables.get(day).push(true);
        const [target, rows] = [...tables].at(-1);
        const relay = getRelay(database);

        const record = {
          id: String(rows.length),
          received: 0,
          table: target,
          line: "error",
          parsed: [],
        };
        relay.publish(record);
        relay.remove(record);
      }
      return [matches.slice(0, Number(sql.split("LIMIT ")[1]))];
    },
  };
  const handlers = new Map();
  const server = {
    get: (path, ...args) => handlers.set(path, args.at(-1)),
    post: jest.fn(),
    addHook: (name, fn) => handlers.set(name, fn),
  };
  const database = { logs: createLogReader(pool) };
  registerRoutes(server, database, {}, () => ({ session: () => true }));
  const raw = Object.assign(new EventEmitter(), {
    writeHead: jest.fn(),
    write: jest.fn(() => true),
    end: jest.fn(),
  });
  async function run() {
    const query = { q: "error" };
    const page = await handlers.get("/api/logs")({ query });
    const count = scenario === "full page" ? 101 : scenario === "empty history" ? 0 : 1;
    if (count) {
      tables.get(day).push(...Array(count).fill(true), false);
      insert = true;
    }
    await handlers.get("/api/logs/live")(
      { headers: {}, query: { ...query, cursor: page.live } },
      { raw, hijack: jest.fn() },
    );
    await jest.advanceTimersByTimeAsync(8000);
    return { raw, count, starts, day, tomorrow };
  }
  return { run, close: handlers.get("preClose") };
}
