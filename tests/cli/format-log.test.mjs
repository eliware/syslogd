import { expect, test } from "@jest/globals";
import formatLog from "../../src/cli/format-log.mjs";
import levels from "../../src/frontend/levels.mjs";

test("colors only the timestamp with the dashboard severity palette", () => {
  const row = { received_at: "time", remote_address: "host", raw_line: "hello\nworld" };
  for (let severity = -1; severity <= 7; severity++) {
    const hex = levels[severity + 1][1].slice(1);
    const rgb = [0, 2, 4].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
    expect(formatLog({ ...row, severity }, true)).toBe(
      "\x1b[38;2;" + rgb.join(";") + "mtime\x1b[0m host hello world",
    );
  }
  expect(formatLog(row, true)).toBe(formatLog({ ...row, severity: -1 }, true));
  expect(formatLog(row)).toBe("time host hello world");
  expect(formatLog({})).toBe("  ");
  expect(formatLog({ ...row, severity: 8 }, true)).toBe(formatLog(row, true));
});

test("removes terminal controls from every field", () => {
  expect(formatLog({ received_at: "t\x1b", remote_address: "h\n", raw_line: "x\x1b[31m" })).toBe(
    "t  h  x [31m",
  );
});
