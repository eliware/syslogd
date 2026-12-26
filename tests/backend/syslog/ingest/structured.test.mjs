import { expect, test } from "@jest/globals";
import parseStructuredMessage from "../../../../src/backend/syslog/ingest/structured.mjs";

test("extracts JSON message fields and severity", () => {
  expect(
    parseStructuredMessage('{"level":"warn","timestamp":"now","hostname":"node","app":"service"}'),
  ).toEqual({
    severity: 4,
    timestamp: "now",
    hostname: "node",
    application: "service",
  });
});

test("returns no structured fields for malformed or plain messages", () => {
  expect(parseStructuredMessage('{"level":"invalid"')).toEqual({});
  expect(parseStructuredMessage("plain message")).toEqual({});
});

test("reads the alternate severity field", () => {
  expect(parseStructuredMessage('{"severity":"notice"}').severity).toBe(5);
});
