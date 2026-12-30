import { expect, test } from "@jest/globals";
import planSyslogWrite from "../../../src/backend/syslog/write-plan.mjs";
import ingest from "../../../src/backend/syslog/ingest.mjs";

const table = "syslog_v2_20260102";
function row(line) {
  return {
    id: "1",
    received: 123,
    transport: "udp",
    address: "127.0.0.1",
    port: 1234,
    ...ingest(line),
  };
}

test("bounds UTF-8 values and their protocol overhead", () => {
  const record = row(JSON.stringify({ message: "😀".repeat(100), nested: { value: "é" } }));
  const full = planSyslogWrite(table, [record], 10000);
  const fields = [
    record.id,
    record.received,
    record.transport,
    record.address,
    record.port,
    record.line,
    ...record.parsed,
  ];
  const values = fields.reduce(
    (sum, value) =>
      sum +
      (value == null ? 0 : typeof value === "number" ? 8 : Buffer.byteLength(String(value)) + 9),
    0,
  );
  const packet = 4 + 10 + Math.ceil(fields.length / 8) + 1 + fields.length * 2 + values;
  expect(packet).toBeGreaterThan(Buffer.byteLength(record.line));
  expect(planSyslogWrite(table, [record], packet).count).toBe(1);
  expect(planSyslogWrite(table, [record], packet - 1).count).toBe(0);
  expect(full.values).toEqual(fields);
  expect((full.sql.match(/\?/g) ?? []).length).toBe(fields.length);
});

test("limits SQL size, row count, and large structured values", () => {
  const small = row("hello");
  const large = row("😀".repeat(500));
  expect(planSyslogWrite(table, [small, large, small], 600).count).toBe(1);
  expect(planSyslogWrite(table, [large], 600).count).toBe(0);
  expect(planSyslogWrite(table, Array(501).fill(small), 1000000).count).toBe(500);
  expect(planSyslogWrite(table, [small], 10).count).toBe(0);
});
