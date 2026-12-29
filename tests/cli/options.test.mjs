import { expect, test } from "@jest/globals";
import options from "../../src/cli/options.mjs";
test("maps filters to log parameters", () => {
  const { params, limit } = options([
    "logs",
    "--host",
    "example",
    "--since",
    "1h",
    "--transport",
    "udp",
    "--facility",
    "23",
    "--severity",
    "error,5,unknown",
  ]);
  expect(limit).toBe(100);
  expect(params.get("severity")).toBe("3,5,-1");
  expect(params.get("minutes")).toBe("60");
  expect(params.get("hostname")).toBe("example");
});
test.each([
  "bad",
  "logs extra",
  "logs --limit 0",
  "logs --limit 1.2",
  "logs --limit 10001",
  "logs --severity bad",
  "logs --since nope",
  "logs --facility 24",
  "logs --transport invalid",
])("rejects %s", (input) => expect(() => options(input.split(" "))).toThrow());

test("recognizes help and version requests", () => {
  expect(options(["--help"])).toEqual({ help: true });
  expect(options(["--version"])).toEqual({ version: true });
});
