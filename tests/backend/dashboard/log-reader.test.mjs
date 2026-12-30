import { expect, jest, test } from "@jest/globals";
import createLogReader from "../../../src/backend/dashboard/log-reader.mjs";
import createCursorCodec from "../../../src/backend/dashboard/cursor.mjs";

const { decode } = createCursorCodec();

test("finds the latest stored identifier across empty daily tables", async () => {
  const pool = {
    query: jest
      .fn()
      .mockResolvedValueOnce([[{ name: "syslog_v2_20261215" }, { name: "syslog_v2_20261216" }]]),
  };
  const reader = createLogReader(pool);
  pool.query.mockResolvedValueOnce([[{ table_name: "syslog_v2_20261215", id: "42" }]]);
  expect(await reader.latest()).toEqual({ table: "syslog_v2_20261215", id: "42" });
  expect(pool.query.mock.calls[1][0]).toContain("UNION ALL");
  expect(pool.query.mock.calls[1][0]).toContain("syslog_v2_20261216");
  pool.query.mockResolvedValueOnce([[{ name: "syslog_v2_20261216" }]]);
  pool.query.mockResolvedValueOnce([[]]);
  expect(await reader.latest()).toBeNull();
  pool.query.mockResolvedValueOnce([[]]);
  expect(await reader.latest()).toBeNull();
});

test("reads across daily tables in both directions", async () => {
  const pool = {
    query: jest
      .fn()
      .mockResolvedValue([
        [{ name: "syslog_v2_20261215" }, { name: "syslog_v2_20261216" }, { name: "invalid" }],
      ]),
    execute: jest.fn(async (sql) => {
      if (sql.includes("syslog_v2_20261215")) return [[{ id: "2" }]];
      return [[{ id: "4" }, { id: "3" }]];
    }),
  };
  const reader = createLogReader(pool);
  const page = await reader.history(null);
  expect(page.rows.map((row) => row.id)).toEqual(["2", "3", "4"]);
  expect(decode(page.live)).toEqual({ table: "syslog_v2_20261216", id: "4" });
  expect(page.previous).toBeNull();
  const next = await reader.after({ table: "syslog_v2_20261215", id: "1" });
  expect(next).toHaveLength(3);
  expect(pool.execute.mock.calls.at(-1)[0]).toContain("ASC");
  await reader.history({ table: "syslog_v2_20261215", id: "3" });
  expect(pool.execute.mock.calls.at(-1)[1]).toEqual(["3"]);
  await reader.after({ table: "syslog_v2_20261216", id: "3" });
});

test("returns a previous cursor only when older rows exist", async () => {
  const pool = { query: jest.fn().mockResolvedValue([[]]), execute: jest.fn() };
  const reader = createLogReader(pool);
  expect(decode((await reader.history(null)).live).id).toBe("0");
  pool.query.mockResolvedValue([[{ name: "syslog_v2_20261216" }]]);
  pool.execute.mockResolvedValue([
    Array.from({ length: 100 }, (_, index) => ({ id: String(100 - index) })),
  ]);
  const page = await reader.history(null);
  expect(page.previous).toBeNull();
  expect(page.rows).toHaveLength(100);
  pool.execute.mockResolvedValue([
    Array.from({ length: 101 }, (_, index) => ({ id: String(101 - index) })),
  ]);
  const older = await reader.history(null);
  expect(decode(older.previous).id).toBe("2");
  expect(older.rows).toHaveLength(100);
});

test("starts an empty history stream after the latest stored row", async () => {
  const pool = {
    query: jest
      .fn()
      .mockResolvedValueOnce([[{ name: "syslog_v2_20261216" }]])
      .mockResolvedValueOnce([[{ table_name: "syslog_v2_20261216", id: "88" }]])
      .mockResolvedValueOnce([[{ name: "syslog_v2_20261216" }]]),
    execute: jest.fn().mockResolvedValue([[]]),
  };
  const page = await createLogReader(pool).history(null, { hostname: "no-match" });
  expect(page.rows).toEqual([]);
  expect(decode(page.live)).toEqual({ table: "syslog_v2_20261216", id: "88" });
});

import { EventEmitter } from "node:events";
import getRelay from "../../../src/backend/dashboard/relay.mjs";
import registerRoutes from "../../../src/backend/dashboard/routes.mjs";

test.each(["empty history", "short poll", "full page", "daily rollover"])(
  "delivers concurrent matches once after %s",
  async (scenario) => {
    jest.useFakeTimers();
    const day = "syslog_v2_20261229";
    const tomorrow = "syslog_v2_20261230";
    const tables = new Map([[day, [false]]]);
    const starts = [];
    let insert = scenario === "empty history";
    const pool = {
      async query(sql) {
        if (sql.includes("information_schema"))
          return [[...tables.keys()].map((name) => ({ name }))];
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
    try {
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
      const events = raw.write.mock.calls
        .filter(([s]) => s.startsWith("id:"))
        .map(([s]) => decode(s.split("\n")[0].slice(4)));
      const expected = Array.from({ length: count }, (_, i) => ({ table: day, id: String(i + 2) }));
      expected.push(
        scenario === "daily rollover"
          ? { table: tomorrow, id: "1" }
          : { table: day, id: String(count ? count + 3 : 2) },
      );
      expect(events).toEqual(expected);
      expect(starts[0]).toEqual([day, 1]);
      expect(starts).toEqual(
        count === 101
          ? [
              [day, 1],
              [day, 101],
            ]
          : [[day, 1]],
      );
    } finally {
      await handlers.get("preClose")();
      jest.useRealTimers();
    }
  },
);
