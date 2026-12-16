import { expect, jest, test } from "@jest/globals";
import createSyslogDatabase from "../../../src/backend/syslog/database.mjs";

test("checks the connection and writes parameterized batches to daily tables", async () => {
  const pool = { query: jest.fn(), execute: jest.fn(), end: jest.fn() };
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
    "INSERT INTO `syslog_v2_20260102` (transport, remote_address, remote_port, raw_line, severity, facility, event_time, hostname, application, pid, msgid, structured, message) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ["udp", "127.0.0.1", 1234, "hello", ...Array(9).fill(null)],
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
