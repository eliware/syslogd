import { test, expect } from "@jest/globals";
import ingest from "../../../src/backend/syslog/ingest.mjs";
test("parses both syslog formats after cleaning credentials", () => {
  const row = ingest(
    '<134>1 2026-01-01T12:00:00Z host app 4 evt [meta a="x"] {"password":"hidden","nested":[{"token":"hidden","api_key":"hidden","refresh_token":"hidden","client_secret":"hidden"}],"text":"password=hidden","n":3}',
  );
  expect(row.line).not.toContain("hidden");
  expect(row.parsed.slice(0, 8)).toEqual([
    6,
    16,
    "2026-01-01T12:00:00Z",
    "host",
    "app",
    "4",
    "evt",
    '[meta a="x"]',
  ]);
  expect(ingest("<11>Dec  1 12:00:00 host proc[3]: error").parsed.at(-1)).toBe("error");
  expect(ingest('{"level":"warn","hostname":"node","app":"service"}').parsed[0]).toBe(4);
  expect(ingest('{"password":"hidden"').line).not.toContain("hidden");
  expect(ingest("plain password=hidden").line).not.toContain("hidden");
  expect(ingest('[{"secret":"hidden"}]').line).not.toContain("hidden");
});
