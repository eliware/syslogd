import { expect, jest, test } from "@jest/globals";
import createLogReader from "../../../src/backend/dashboard/log-reader.mjs";
import createCursorCodec from "../../../src/backend/dashboard/cursor.mjs";

const { decode } = createCursorCodec();

test("finds the latest stored identifier across empty daily tables", async () => {
  const pool = {
    query: jest
      .fn()
      .mockResolvedValueOnce([[{ name: "syslog_v2_20261215" }, { name: "syslog_v2_20261216" }]])
      .mockResolvedValueOnce([[{ id: null }]])
      .mockResolvedValueOnce([[{ id: "42" }]]),
  };
  const reader = createLogReader(pool);
  expect(await reader.latest()).toEqual({ table: "syslog_v2_20261215", id: "42" });
  pool.query.mockResolvedValue([[]]);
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

test("returns a cursor for a full page and an empty stream position", async () => {
  const pool = { query: jest.fn().mockResolvedValue([[]]), execute: jest.fn() };
  const reader = createLogReader(pool);
  expect(decode((await reader.history(null)).live).id).toBe("0");
  pool.query.mockResolvedValue([[{ name: "syslog_v2_20261216" }]]);
  pool.execute.mockResolvedValue([
    Array.from({ length: 100 }, (_, index) => ({ id: String(100 - index) })),
  ]);
  const page = await reader.history(null);
  expect(decode(page.previous).id).toBe("1");
  expect(page.rows).toHaveLength(100);
});
