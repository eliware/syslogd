import { expect, test, jest } from "@jest/globals";
import matches from "../../../src/backend/dashboard/matches.mjs";

test("matches log fields, text and time limits", () => {
  jest.useFakeTimers();
  const now = Date.now();
  const row = {
    received_at: new Date(now).toISOString(),
    hostname: "GâtE",
    application: "app",
    transport: "udp",
    facility: 0,
    severity: 3,
    remote_address: "local",
    raw_line: "Error",
  };
  const accept = matches({
    hostname: "gate,other",
    application: "app",
    transport: "udp",
    facility: "0",
    severity: "3,4",
    remote_address: "local",
    q: "error",
    exclude: "skip",
    from: String(now),
    until: String(now + 1),
    minutes: "5",
  });
  expect(accept(row)).toBe(true);
  for (const change of [
    { hostname: null },
    { transport: "tcp" },
    { raw_line: "error skip" },
    { raw_line: "ok" },
    { received_at: new Date(now + 1).toISOString() },
  ])
    expect(accept({ ...row, ...change })).toBe(false);
  expect(matches({ hostname: Array(24).fill("bad").concat("gate").join(",") })(row)).toBe(false);
  jest.useRealTimers();
});
