import { expect, jest, test } from "@jest/globals";
import createSyslogCollector from "../../../src/backend/syslog/collector.mjs";

function createFixture() {
  const listeners = { start: jest.fn(), stop: jest.fn(), isReady: jest.fn(() => true) };
  const database = { write: jest.fn().mockResolvedValue(undefined) };
  const log = { error: jest.fn() };
  let onMessage;
  let tick;
  const cancel = jest.fn();
  const collector = createSyslogCollector({
    database,
    port: 1514,
    log,
    createListeners: (options) => ((onMessage = options.onMessage), listeners),
    schedule: (callback) => ((tick = callback), 42),
    cancel,
    now: () => new Date(2026, 0, 2),
  });
  return {
    collector,
    database,
    log,
    listeners,
    cancel,
    send: (line) => onMessage({ transport: "udp", address: "127.0.0.1", port: 1234, line }),
    tick: () => tick(),
  };
}

test("batches messages and drains them on shutdown", async () => {
  const fixture = createFixture();
  await fixture.collector.start();
  expect(fixture.collector.isReady()).toBe(true);
  fixture.tick();
  fixture.send("one");
  fixture.send("two");
  fixture.tick();
  fixture.tick();
  await fixture.collector.stop();
  expect(fixture.database.write).toHaveBeenCalledTimes(1);
  expect(fixture.database.write).toHaveBeenCalledWith("syslog_v2_20260102", [
    expect.objectContaining({ line: "one" }),
    expect.objectContaining({ line: "two" }),
  ]);
  expect(fixture.cancel).toHaveBeenCalledWith(42);
});

test("retries a failed batch and rejects shutdown if the database remains unavailable", async () => {
  const fixture = createFixture();
  fixture.database.write.mockRejectedValue(new Error("offline"));
  await fixture.collector.start();
  fixture.send('{"password":"sentinel-123"}');
  await expect(fixture.collector.stop()).rejects.toThrow("Unable to flush syslog messages");
  expect(fixture.log.error).toHaveBeenCalled();
  fixture.database.write.mockResolvedValue(undefined);
  await fixture.collector.stop();
  const attempts = fixture.database.write.mock.calls;
  expect(attempts[0][1][0]).toBe(attempts[1][1][0]);
  expect(JSON.stringify(attempts)).not.toContain("sentinel-123");
  expect(attempts[0][1][0].line).toContain("[REDACTED]");
  expect(fixture.database.write).toHaveBeenCalledTimes(2);
});

test("limits message size and buffer size", async () => {
  const fixture = createFixture();
  await fixture.collector.start();
  fixture.send("x".repeat(65536));
  for (let index = 0; index < 10001; index += 1) fixture.send("x");
  expect(fixture.collector.isReady()).toBe(false);
  expect(fixture.log.error).toHaveBeenCalledWith("Syslog message exceeds the database limit");
  expect(fixture.log.error).toHaveBeenCalledWith("Syslog buffer is full");
  await fixture.collector.stop();
  expect(fixture.database.write).toHaveBeenCalledTimes(20);
});

test("constructs the default listener and timer without starting them", () => {
  expect(createSyslogCollector({ database: {}, port: 514, log: {} }).isReady()).toBe(false);
});

test("separates messages received on different dates", async () => {
  let receive;
  const database = { write: jest.fn().mockResolvedValue(undefined) };
  const dates = [new Date(2026, 0, 2), new Date(2026, 0, 3)];
  const collector = createSyslogCollector({
    database,
    port: 1514,
    log: { error: jest.fn() },
    createListeners: ({ onMessage }) => {
      receive = onMessage;
      return { start: jest.fn(), stop: jest.fn(), isReady: () => true };
    },
    schedule: () => 1,
    cancel: jest.fn(),
    now: () => dates.shift(),
  });
  await collector.start();
  receive({ line: "first" });
  receive({ line: "second" });
  await collector.stop();
  expect(database.write.mock.calls.map(([table]) => table)).toEqual([
    "syslog_v2_20260102",
    "syslog_v2_20260103",
  ]);
});

test("uses the local clock by default", async () => {
  let receive;
  const database = { write: jest.fn().mockResolvedValue(undefined) };
  const collector = createSyslogCollector({
    database,
    port: 1514,
    log: { error: jest.fn() },
    createListeners: ({ onMessage }) => {
      receive = onMessage;
      return { start: jest.fn(), stop: jest.fn(), isReady: () => true };
    },
    schedule: () => 1,
    cancel: jest.fn(),
  });
  await collector.start();
  receive({ line: "message" });
  await collector.stop();
  expect(database.write.mock.calls[0][0]).toMatch(/^syslog_v2_\d{8}$/);
});
