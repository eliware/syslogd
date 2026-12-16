import { expect, jest, test } from "@jest/globals";
import run from "../../src/cli/run.mjs";
const env = { SYSLOGD_API_TOKEN: "example" };
const row = { received_at: "time", remote_address: "host", raw_line: "hello\nworld" };
function setup() {
  const request = jest.fn(),
    write = jest.fn(),
    report = jest.fn();
  return {
    request,
    write,
    report,
    cli: (args, settings = env) => run(args, settings, "19", write, report, request),
  };
}
test("prints usage and validates configuration before requests", async () => {
  const { request, cli } = setup();
  expect(await cli([])).toBe(0);
  expect(await cli(["--help"])).toBe(0);
  expect(await cli(["--version"])).toBe(0);
  expect(await cli(["bad"])).toBe(2);
  expect(await cli(["logs"], {})).toBe(1);
  for (const url of ["http://example.com", "file:///tmp"])
    expect(await cli(["logs"], { ...env, SYSLOGD_API_URL: url })).toBe(1);
  expect(request).not.toHaveBeenCalled();
});
test("requests older pages and prints chronological lines", async () => {
  const { request, write, cli } = setup();
  request
    .mockResolvedValueOnce(Response.json({ rows: [row], previous: "old", live: "start" }))
    .mockResolvedValueOnce(Response.json({ rows: [row, row], previous: "more" }));
  expect(await cli(["logs", "--limit", "2"])).toBe(0);
  expect(request.mock.calls[1][0].searchParams.get("before")).toBe("old");
  expect(request.mock.calls[0][1]).toEqual({
    headers: { Authorization: "Bearer example" },
    redirect: "error",
  });
  expect(write).toHaveBeenCalledTimes(2);
  expect(write).toHaveBeenCalledWith("time host hello world");
});
test("follows JSON events and reports closed streams", async () => {
  const { request, write, cli, report } = setup();
  request
    .mockResolvedValueOnce(Response.json({ rows: [], live: "start" }))
    .mockResolvedValueOnce(
      new Response(": heartbeat\n\nid: 1\ndata: " + JSON.stringify(row) + "\n\n"),
    );
  expect(
    await cli(["logs", "-f", "--json"], { ...env, SYSLOGD_API_URL: "https://example.com" }),
  ).toBe(1);
  expect(write).toHaveBeenCalledWith(JSON.stringify(row));
  expect(request.mock.calls[1][0].searchParams.get("cursor")).toBe("start");
  expect(report).toHaveBeenCalledWith("The live stream closed.");
});
test("reports status without response bodies", async () => {
  const { request, cli, report } = setup();
  request.mockResolvedValue(new Response("private", { status: 401 }));
  expect(await cli(["logs"])).toBe(1);
  expect(report).toHaveBeenCalledWith("The log API returned HTTP 401.");
});

test("uses timestamp colors on terminals unless NO_COLOR is set", async () => {
  const original = Object.getOwnPropertyDescriptor(process.stdout, "isTTY");
  Object.defineProperty(process.stdout, "isTTY", { configurable: true, value: true });
  try {
    const { request, write, cli } = setup();
    request.mockImplementation(async () =>
      Response.json({ rows: [{ ...row, severity: 3 }], previous: null }),
    );
    await cli(["logs"]);
    expect(write.mock.calls[0][0]).toContain("\x1b[38;2;");
    await cli(["logs"], { ...env, NO_COLOR: "" });
    expect(write.mock.calls[1][0]).toBe("time host hello world");
    await cli(["logs", "--json"]);
    expect(write.mock.calls[2][0]).toBe(JSON.stringify({ ...row, severity: 3 }));
  } finally {
    if (original) Object.defineProperty(process.stdout, "isTTY", original);
    else delete process.stdout.isTTY;
  }
});
