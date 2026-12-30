import { expect, jest, test } from "@jest/globals";
import subject from "../../../../src/backend/syslog/collector/queue.mjs";

test("retains uncommitted records and flushes each day separately", async () => {
  const write = jest.fn().mockRejectedValueOnce(Error()).mockResolvedValue(1);
  const remove = jest.fn();
  const queue = subject({ write }, { remove }, { error: jest.fn() });
  const first = { table: "syslog_v2_20261229" };
  const second = { table: "syslog_v2_20261230" };
  queue.push(first);
  queue.push(second);
  expect(await queue.flush()).toBe(false);
  expect(remove).not.toHaveBeenCalled();
  await queue.finish();
  expect(write.mock.calls).toEqual([
    [first.table, [first]],
    [first.table, [first]],
    [second.table, [second]],
  ]);
  expect(remove.mock.calls.map(([row]) => row)).toEqual([first, second]);
});
