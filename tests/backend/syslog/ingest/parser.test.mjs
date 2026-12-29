import { expect, test } from "@jest/globals";
import parseMessage from "../../../../src/backend/syslog/ingest/parser.mjs";

test("parses modern syslog headers and structured fields", () => {
  expect(
    parseMessage('<134>1 2026-01-01T12:00:00Z host app 4 evt [meta a="x"] message').slice(0, 8),
  ).toEqual([6, 16, "2026-01-01T12:00:00Z", "host", "app", "4", "evt", '[meta a="x"]']);
});

test("parses classic headers and JSON message fields", () => {
  expect(parseMessage("<11>Dec  1 12:00:00 host proc[3]: error").slice(0, 8)).toEqual([
    3,
    1,
    "Dec  1 12:00:00",
    "host",
    "proc",
    "3",
    null,
    null,
  ]);
  expect(parseMessage("<11>Dec  1 12:00:00 host proc: error").slice(2, 5)).toEqual([
    "Dec  1 12:00:00",
    "host",
    "proc",
  ]);
  expect(parseMessage("<11>Dec  1 12:00:00 host proc: error").at(-1)).toBe("error");
  expect(parseMessage('{"level":"warn","hostname":"node","app":"service"}').slice(0, 5)).toEqual([
    4,
    -1,
    null,
    "node",
    "service",
  ]);
});

test("keeps unrecognized input as message text", () => {
  expect(parseMessage("plain message").at(-1)).toBe("plain message");
});
