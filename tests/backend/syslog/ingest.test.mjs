import { test, expect } from "@jest/globals";
import ingest from "../../../src/backend/syslog/ingest.mjs";
test("redacts credentials before returning the message", () => {
  const row = ingest(
    '<134>1 2026-01-01T12:00:00Z host app 4 evt [meta a="x"] {"password":"hidden","nested":[{"token":"hidden","api_key":"hidden","refresh_token":"hidden","client_secret":"hidden"}],"text":"password=hidden","n":3}',
  );
  expect(row.line).not.toContain("hidden");
  expect(ingest('{"password":"hidden"').line).not.toContain("hidden");
  expect(ingest("plain password=hidden").line).not.toContain("hidden");
  expect(ingest('[{"secret":"hidden"}]').line).not.toContain("hidden");
});
