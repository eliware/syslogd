import { expect, test, jest } from "@jest/globals";
import { EventEmitter } from "node:events";
import stream from "../../../src/backend/dashboard/stream.mjs";
import getRelay from "../../../src/backend/dashboard/relay.mjs";

const table = "syslog_v2_20261230";
function setup() {
  const database = { logs: { after: jest.fn().mockResolvedValue([]) } };
  const relay = getRelay(database);
  let id = 0;
  const publish = (line = "match") =>
    relay.publish({ id: String(++id), line, table, received: 1, parsed: [] });
  const clients = new Set();
  const open = async (id = "0", auth = () => true) => {
    const raw = Object.assign(new EventEmitter(), {
      write: jest.fn(() => true),
      writeHead: jest.fn(),
      end: jest.fn(),
    });
    await stream(
      database,
      { query: { q: "match" } },
      { raw, hijack: jest.fn() },
      { table, id },
      clients,
      auth,
    );
    return raw;
  };
  return { open, publish, clients, database, relay };
}
test("replays pending matches once and resumes from the last event", async () => {
  const { publish, open, database, relay, clients } = setup();
  publish("other");
  publish();
  const row = relay.subscribe(jest.fn()).snapshot[1];
  database.logs.after.mockResolvedValueOnce([row]);
  const first = await open();
  expect(first.write).toHaveBeenCalledTimes(2);
  first.emit("close");
  publish();
  const second = await open(row.id);
  expect(second.write).toHaveBeenCalledTimes(2);
  second.emit("close");
  expect(clients.size).toBe(0);
});
test("bounds stalled readers independently of other readers", async () => {
  const { publish, open, clients } = setup();
  const slow = await open(),
    fast = await open();
  slow.write.mockReturnValue(false);
  for (let i = 0; i < 258; i++) publish();
  expect(slow.end).toHaveBeenCalled();
  expect(fast.write).toHaveBeenCalledTimes(259);
  expect(clients.size).toBe(1);
  fast.emit("close");
});

test("checks access before each event and isolates write errors", async () => {
  const { open, publish, clients } = setup();
  const expired = await open("0", () => false);
  const broken = await open();
  broken.write.mockImplementation(() => {
    throw Error("closed");
  });
  publish("skip");
  expect(clients.size).toBe(2);
  publish();
  expect(expired.write).toHaveBeenCalledTimes(1);
  expect(broken.end).toHaveBeenCalled();
  expect(clients.size).toBe(0);
});

test("keeps idle streams open without another database read", async () => {
  jest.useFakeTimers();
  const { open, publish, database } = setup();
  const raw = await open();
  raw.write.mockReturnValueOnce(false);
  await jest.advanceTimersByTimeAsync(60000);
  expect(database.logs.after).toHaveBeenCalledTimes(1);
  publish();
  expect(raw.write).toHaveBeenCalledTimes(2);
  raw.emit("drain");
  await Promise.resolve();
  expect(raw.write).toHaveBeenCalledTimes(3);
  raw.emit("close");
  jest.useRealTimers();
});

test.each(["snapshot", "history"])("stops %s replay on disconnect", async (mode) => {
  const { database, relay, publish } = setup();
  publish();
  publish();
  const raw = Object.assign(new EventEmitter(), { writeHead: jest.fn(), end: jest.fn() });
  raw.write = jest.fn((chunk) => {
    if (chunk.startsWith("id:")) {
      raw.emit("close");
      return false;
    }
    return true;
  });
  if (mode === "history")
    database.logs.after.mockResolvedValueOnce(relay.subscribe(jest.fn()).snapshot);
  await stream(
    database,
    { query: {} },
    { raw, hijack: jest.fn() },
    { table, id: "0" },
    new Set(),
    () => true,
  );
  expect(raw.write).toHaveBeenCalledTimes(2);
  expect(raw.listenerCount("drain")).toBe(0);
});
