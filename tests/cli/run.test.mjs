import Fastify from "fastify";
import { expect, jest, test } from "@jest/globals";
import run from "../../src/cli/run.mjs";
import registerDashboardRoutes from "../../src/backend/dashboard/routes.mjs";
import createCursorCodec from "../../src/backend/dashboard/cursor.mjs";
const env = { SYSLOGD_API_TOKEN: "example" };
const row = { received_at: "time", remote_address: "host", raw_line: "hello\nworld" };
function setup() {
  const request = jest.fn(),
    write = jest.fn(),
    report = jest.fn(),
    wait = jest.fn().mockResolvedValue();
  return {
    request,
    write,
    report,
    wait,
    cli: (args, settings = env) => run(args, settings, "19", write, report, request, wait),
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
test("reconnects from the last printed event and preserves authentication failures", async () => {
  const { request, write, cli, report, wait } = setup();
  const rowWithCursor = { ...row, cursor: "body-cursor" };
  request
    .mockResolvedValueOnce(Response.json({ rows: [], live: "start" }))
    .mockResolvedValueOnce(
      new Response(
        ": heartbeat\n\nid: next\ndata: " +
          JSON.stringify(row) +
          "\n\nid: \ndata: " +
          JSON.stringify(rowWithCursor) +
          "\n\nid: \ndata: " +
          JSON.stringify(row) +
          "\n\n",
      ),
    )
    .mockResolvedValueOnce(new Response("private", { status: 401 }));
  expect(
    await cli(["logs", "-f", "--json"], { ...env, SYSLOGD_API_URL: "https://example.com" }),
  ).toBe(1);
  expect(write).toHaveBeenCalledTimes(3);
  expect(write).toHaveBeenCalledWith(JSON.stringify(row));
  expect(request.mock.calls[1][0].searchParams.get("cursor")).toBe("start");
  expect(request.mock.calls[2][0].searchParams.get("cursor")).toBe("body-cursor");
  expect(wait).toHaveBeenCalledWith(1000);
  expect(report).toHaveBeenCalledWith("The log API returned HTTP 401.");
});

test("uses bounded reconnect delays after transient stream closures", async () => {
  const { request, cli, wait } = setup();
  request
    .mockResolvedValueOnce(Response.json({ rows: [], live: "start" }))
    .mockResolvedValueOnce(new Response("private", { status: 503 }))
    .mockResolvedValueOnce(new Response("private", { status: 429 }))
    .mockResolvedValueOnce(new Response(""))
    .mockResolvedValueOnce(new Response(""))
    .mockResolvedValueOnce(new Response(""))
    .mockResolvedValueOnce(new Response(""))
    .mockResolvedValueOnce(new Response(""))
    .mockResolvedValueOnce(new Response(""))
    .mockResolvedValueOnce(new Response(""))
    .mockResolvedValueOnce(new Response(""))
    .mockResolvedValueOnce(new Response(""))
    .mockResolvedValueOnce(new Response("private", { status: 401 }));
  expect(await cli(["logs", "-f"])).toBe(1);
  expect(wait.mock.calls.map(([milliseconds]) => milliseconds)).toEqual([
    1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000, 30000, 30000, 30000,
  ]);
  expect(
    request.mock.calls.slice(1).every(([url]) => url.searchParams.get("cursor") === "start"),
  ).toBe(true);
});

test("reports malformed events instead of retrying the stream", async () => {
  const { request, cli, report, wait } = setup();
  request
    .mockResolvedValueOnce(Response.json({ rows: [], live: "start" }))
    .mockResolvedValueOnce(new Response("id: next\ndata: invalid-json\n\n"));
  expect(await cli(["logs", "-f"])).toBe(1);
  expect(wait).not.toHaveBeenCalled();
  expect(report).toHaveBeenCalledWith("Could not read the log API.");
});

test("runs the CLI through the live HTTP route for a burst and reconnect", async () => {
  const app = Fastify();
  const serverEnvironment = { SYSLOGD_API_TOKEN: "example" };
  const { encode } = createCursorCodec();
  const startCursor = encode("syslog_v2_20261216", "1");
  const rows = Array.from({ length: 100 }, (_, index) => ({
    cursor: encode("syslog_v2_20261216", String(index + 2)),
    raw_line: "x".repeat(1024),
    received_at: "time",
    remote_address: "host",
  }));
  const auth = {
    session: jest.fn().mockReturnValue(true),
    login: jest.fn(),
    callback: jest.fn(),
    logout: jest.fn(),
  };
  let polls = 0;
  const logs = {
    history: jest.fn().mockResolvedValue({ rows: [], live: startCursor, previous: null }),
    latest: jest.fn(),
    after: jest.fn(async () => {
      polls += 1;
      if (polls === 1) return rows;
      serverEnvironment.SYSLOGD_API_TOKEN = "";
      auth.session.mockReturnValue(false);
      throw Error("simulated transient read failure");
    }),
  };
  registerDashboardRoutes(app, { logs }, serverEnvironment, () => auth);
  const address = await app.listen({ host: "127.0.0.1", port: 0 });
  const writes = [];
  const waits = [];
  const report = jest.fn();
  try {
    const result = await run(
      ["logs", "-f", "--json"],
      { SYSLOGD_API_TOKEN: "example", SYSLOGD_API_URL: address },
      "25",
      (value) => writes.push(value),
      report,
      globalThis.fetch,
      async (milliseconds) => waits.push(milliseconds),
    );
    expect(result).toBe(1);
    expect(writes).toHaveLength(100);
    expect(JSON.parse(writes[0]).cursor).toBe(rows[0].cursor);
    expect(JSON.parse(writes.at(-1)).cursor).toBe(rows.at(-1).cursor);
    expect(logs.after.mock.calls[1][0]).toEqual({ table: "syslog_v2_20261216", id: "101" });
    expect(waits).toEqual([1000]);
    expect(report).toHaveBeenCalledWith("The log API returned HTTP 401.");
  } finally {
    await app.close();
  }
});

test("uses the default bounded reconnect timer", async () => {
  jest.useFakeTimers();
  const request = jest
    .fn()
    .mockResolvedValueOnce(Response.json({ rows: [], live: "start" }))
    .mockResolvedValueOnce(new Response(""))
    .mockResolvedValueOnce(new Response("private", { status: 401 }));
  const report = jest.fn();
  try {
    const result = run(["logs", "-f"], env, "19", jest.fn(), report, request);
    await jest.advanceTimersByTimeAsync(1000);
    expect(await result).toBe(1);
    expect(report).toHaveBeenCalledWith("The log API returned HTTP 401.");
  } finally {
    jest.useRealTimers();
  }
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
