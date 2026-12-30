import { expect, jest, test } from "@jest/globals";
import createSyslogDatabase from "../../../src/backend/syslog/database.mjs";

test("checks the connection and writes parameterized batches to daily tables", async () => {
  const pool = {
    query: jest.fn().mockResolvedValue([[{ packetLimit: 1048576 }]]),
    execute: jest.fn(),
    end: jest.fn(),
  };
  const createPool = jest.fn(() => pool);
  const database = createSyslogDatabase({ database: "syslog" }, createPool);
  expect(createPool).toHaveBeenCalledWith({
    database: "syslog",
    connectionLimit: 4,
    charset: "utf8mb4",
  });
  await database.check();
  expect(pool.query).toHaveBeenCalledWith("SELECT 1");
  expect(pool.execute.mock.calls[0][0]).toContain("CREATE TABLE IF NOT EXISTS");
  const table = "syslog_v2_20260102";
  const rows = [
    {
      id: "1",
      received: 123,
      transport: "udp",
      address: "127.0.0.1",
      port: 1234,
      line: "hello",
      parsed: Array(9).fill(null),
    },
  ];
  await database.write(table, rows);
  await database.write(table, rows);
  expect(pool.execute).toHaveBeenLastCalledWith(
    "INSERT INTO `syslog_v2_20260102` (id, received_at, transport, remote_address, remote_port, raw_line, severity, facility, event_time, hostname, application, pid, msgid, structured, message) VALUES (?, FROM_UNIXTIME(CAST(? AS DECIMAL(16,0)) / 1000), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ["1", 123, "udp", "127.0.0.1", 1234, "hello", ...Array(9).fill(null)],
  );
  expect(pool.execute).toHaveBeenCalledTimes(4);
  await expect(database.write("unsafe", rows)).rejects.toThrow("Invalid syslog table name");
  await database.close();
  expect(pool.end).toHaveBeenCalledTimes(1);
});

test("creates a lazy pool with the default factory", async () => {
  const database = createSyslogDatabase({ host: "localhost" });
  await database.close();
});

test("splits rejected packets and returns only the committed prefix", async () => {
  const pool = {
    query: jest.fn().mockResolvedValue([[{ packetLimit: 2000 }]]),
    execute: jest.fn().mockResolvedValue(undefined),
  };
  const database = createSyslogDatabase({}, () => pool);
  const rows = Array.from({ length: 4 }, () => ({
    transport: "udp",
    address: "127.0.0.1",
    port: 1234,
    line: "😀".repeat(50),
    parsed: Array(9).fill(null),
  }));
  pool.execute
    .mockResolvedValueOnce(undefined)
    .mockRejectedValueOnce(Object.assign(new Error(), { code: "ER_DATA_TOO_LONG" }));
  const count = await database.write("syslog_v2_20260102", rows);
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThan(4);
  expect(pool.execute.mock.calls.at(-1)[1]).toHaveLength(count * 15);
  expect(pool.query).toHaveBeenCalledWith("SELECT @@max_allowed_packet AS packetLimit");
});

test("rejects oversized rows and propagates transient failures", async () => {
  const pool = {
    query: jest
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue([[{ packetLimit: 600 }]]),
    execute: jest.fn().mockResolvedValue(undefined),
  };
  const database = createSyslogDatabase({}, () => pool);
  const row = {
    transport: "udp",
    address: "local",
    port: 1,
    line: "😀".repeat(500),
    parsed: Array(9).fill(null),
  };
  await expect(database.write("syslog_v2_20260102", [row])).rejects.toThrow("offline");
  await expect(database.write("syslog_v2_20260102", [row])).rejects.toMatchObject({
    code: "ROW_REJECTED",
  });
  row.line = "small";
  pool.execute.mockRejectedValueOnce(Object.assign(new Error(), { code: "ER_DATA_TOO_LONG" }));
  await expect(database.write("syslog_v2_20260102", [row])).rejects.toMatchObject({
    code: "ROW_REJECTED",
  });
  pool.execute.mockRejectedValueOnce(new Error("temporary"));
  await expect(database.write("syslog_v2_20260102", [row])).rejects.toThrow("temporary");
  expect(await database.write("syslog_v2_20260102", [row])).toBe(1);
});

test("recovers a committed insert after a lost acknowledgement", async () => {
  const conflict = Object.assign(Error(), { code: "ER_DUP_ENTRY" });
  const pool = {
    query: jest.fn().mockResolvedValue([[{ packetLimit: 10000 }]]),
    execute: jest
      .fn()
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(conflict)
      .mockResolvedValueOnce([[{ raw_line: "test" }]])
      .mockRejectedValueOnce(conflict)
      .mockResolvedValueOnce([[]]),
  };
  const database = createSyslogDatabase({}, () => pool);
  const rows = [{ id: "42", received: 1, line: "test", parsed: [] }];
  expect(await database.write("syslog_v2_20261230", rows)).toBe(1);
  await expect(database.write("syslog_v2_20261230", rows)).rejects.toBe(conflict);
});

test("keeps one stored record when the writer retries the same message", async () => {
  const stored = new Map();
  const pool = {
    query: jest.fn().mockResolvedValue([[{ packetLimit: 10000 }]]),
    async execute(sql, values) {
      if (sql.startsWith("CREATE")) return;
      const [id] = values;
      if (sql.startsWith("SELECT raw_line")) return [[{ raw_line: stored.get(id)[5] }]];
      if (stored.has(id)) throw Object.assign(Error(), { code: "ER_DUP_ENTRY" });
      stored.set(id, [...values]);
    },
  };
  const database = createSyslogDatabase({}, () => pool);
  const row = {
    id: "42",
    received: 123,
    transport: "tcp",
    address: "127.0.0.1",
    port: 1234,
    line: "test",
    parsed: [6, 1, ...Array(7).fill(null)],
  };
  for (let attempt = 0; attempt < 2; attempt++) {
    expect(await database.write("syslog_v2_20261230", [row])).toBe(1);
    expect([...stored.values()]).toEqual([
      ["42", 123, "tcp", "127.0.0.1", 1234, "test", 6, 1, ...Array(7).fill(null)],
    ]);
  }
});
