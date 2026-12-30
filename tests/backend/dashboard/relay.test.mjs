import { expect, test, jest } from "@jest/globals";
import getRelay from "../../../src/backend/dashboard/relay.mjs";
import collector from "../../../src/backend/syslog/collector.mjs";

test("delivers redacted rows before storage and retries without a second event", async () => {
  jest.useFakeTimers();
  let receive, flush;
  const database = {
    logs: { latest: async () => ({ id: "7000000000000000000" }) },
    write: jest.fn().mockRejectedValueOnce(Error()).mockResolvedValue(1),
  };
  const service = collector({
    database,
    log: { error: jest.fn() },
    createListeners: ({ onMessage }) => {
      receive = onMessage;
      return { start: jest.fn(), stop: jest.fn() };
    },
    schedule: (fn) => {
      flush = fn;
    },
    cancel: jest.fn(),
  });
  const relay = getRelay(database);
  const send = jest.fn();
  const sub = relay.subscribe(send);
  await service.start();
  receive({ transport: "tcp", port: 42, address: "local", line: '{"password":"sentinel-123"}' });
  expect(database.write).not.toHaveBeenCalled();
  const id = send.mock.calls[0][0].id;
  expect(typeof id).toBe("string");
  expect(BigInt(id)).toBeGreaterThan(7000000000000000000n);
  expect(JSON.stringify(send.mock.calls)).not.toContain("sentinel-123");
  flush();
  await jest.advanceTimersByTimeAsync(0);
  expect(relay.subscribe(jest.fn()).snapshot).toHaveLength(1);
  await service.stop();
  expect(database.write).toHaveBeenCalledTimes(2);
  expect(database.write.mock.calls[1][1][0].id).toBe(id);
  expect(send).toHaveBeenCalledTimes(1);
  expect(relay.subscribe(jest.fn()).snapshot).toHaveLength(0);
  sub.cancel();
  jest.useRealTimers();
});
