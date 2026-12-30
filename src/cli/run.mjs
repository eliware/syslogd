import followLogs from "./run/follow.mjs";
import options from "./options.mjs";
import formatLog from "./format-log.mjs";
import informational from "./informational.mjs";
import useColor from "./color-policy.mjs";

export default async function run(args, env, version, write, report, request, wait = delay) {
  let command;
  try {
    command = options(args);
  } catch {
    report("Invalid arguments. Run syslog-cli --help.");
    return 2;
  }
  const message = informational(command, version);
  if (message !== undefined) {
    write(message);
    return 0;
  }
  const token = env.SYSLOGD_API_TOKEN;
  if (!token) {
    report("Set SYSLOGD_API_TOKEN.");
    return 1;
  }
  const { params, limit, json, follow } = command;
  const color = useColor(process.stdout.isTTY, env);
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
    if (follow) await followLogs({ params, cursor, get, print, wait });
    return 0;
  } catch {
    report(failure);
    return 1;
  }
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
