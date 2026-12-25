import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import options from "./options.mjs";
import formatLog from "./format-log.mjs";

const help = `Usage: syslog-cli logs [options]
  --limit N            Show 1 to 10000 messages. The default is 100.
  --follow, -f         Continue with live messages.
  --json               Print one JSON object per line.
  --severity LIST      Use comma-separated names or codes from 0 to 7.
  --since DURATION     Use minutes, hours or days (15m, 1h, 7d).
  --host NAME          Match a hostname.
  --source IP          Match a sender address.
  --app NAME           Match an application.
  --facility CODE      Use a code from 0 to 23.
  --transport TYPE     Use tcp or udp.
  --search TEXT        Include matching text.
  --exclude TEXT       Exclude matching text.
  --help, -h           Show help.
  --version, -v        Show the version.`;

export default async function run(args, env, version, write, report, request, wait = delay) {
  let command;
  try {
    command = options(args);
  } catch {
    report("Invalid arguments. Run syslog-cli --help.");
    return 2;
  }
  if (command.help || command.version) {
    write(command.help ? help : version);
    return 0;
  }
  const token = env.SYSLOGD_API_TOKEN;
  if (!token) {
    report("Set SYSLOGD_API_TOKEN.");
    return 1;
  }
  const { params, limit, json, follow } = command;
  const color = Boolean(process.stdout.isTTY && !("NO_COLOR" in env));
  function print(row) {
    write(json ? JSON.stringify(row) : formatLog(row, color));
  }
  let failure = "Check SYSLOGD_API_URL. Use HTTPS for remote connections.";
  try {
    const base = new URL(env.SYSLOGD_API_URL || "http://127.0.0.1:1090");
    if (
      base.protocol !== "https:" &&
      !(base.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname))
    )
      throw Error();
    async function get(path) {
      failure = "Could not read the log API.";
      const response = await request(new URL(path + "?" + params, base), {
        headers: { Authorization: "Bearer " + token },
        redirect: "error",
      });
      if (!response.ok) {
        failure = "The log API returned HTTP " + response.status + ".";
        const error = Error();
        error.status = response.status;
        throw error;
      }
      return response;
    }
    const rows = [];
    let cursor;
    do {
      const page = await (await get("/api/logs")).json();
      cursor ??= page.live;
      rows.unshift(...page.rows);
      if (!page.previous) break;
      params.set("before", page.previous);
    } while (rows.length < limit);
    for (const row of rows.slice(-limit)) print(row);
    if (follow) {
      params.delete("before");
      let lastCursor = cursor;
      let retries = 0;
      while (true) {
        params.set("cursor", lastCursor);
        let eventCursor = lastCursor;
        let received = false;
        try {
          const response = await get("/api/logs/live");
          const lines = createInterface({
            input: Readable.fromWeb(response.body),
            crlfDelay: Infinity,
          });
          for await (const line of lines) {
            if (line.startsWith("id: ")) eventCursor = line.slice(4);
            if (line.startsWith("data: ")) {
              const row = JSON.parse(line.slice(6));
              print(row);
              lastCursor = eventCursor || row.cursor || lastCursor;
              received = true;
            }
          }
        } catch (error) {
          if (error instanceof SyntaxError) throw error;
          if (error.status && error.status < 500 && ![408, 425, 429].includes(error.status))
            throw error;
        }
        if (received) retries = 0;
        await wait([1000, 2000, 4000, 8000, 16000, 30000][Math.min(retries, 5)]);
        retries = Math.min(retries + 1, 5);
      }
    }
    return 0;
  } catch {
    report(failure);
    return 1;
  }
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
