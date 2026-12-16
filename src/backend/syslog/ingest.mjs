import redactMessage from "./redaction.mjs";

export default function ingest(input) {
  const line = redactMessage(input);
  const pri = /^<(\d{1,3})>/.exec(line);
  const number = Number(pri?.[1]);
  const body = line.replace(/^<\d{1,3}>/, "");
  const modern = /^\d{1,3} (\S+) (\S+) (\S+) (\S+) (\S+) (-|(?:\[(?:\\.|[^\]\\])*\])+)(?: |$)/.exec(
    body,
  );
  const classic = /^([A-Z][a-z]{2} +\d{1,2} \d\d:\d\d:\d\d) (\S+) ([^[: ]+)(?:\[(\d+)\])?: */.exec(
    body,
  );
  const [header, event_time, hostname, application, pid, msgid, structured] = modern ??
    classic ?? [""];
  const message = body.slice(header.length);
  let data = {};
  if (message.startsWith("{")) {
    try {
      data = JSON.parse(message);
    } catch {
      data = {};
    }
  }
  const priority = data.level ?? data.severity;
  const level = [
    "emergency",
    "alert",
    "critical",
    "error",
    "warning",
    "notice",
    "info",
    "debug",
  ].indexOf(
    (typeof priority === "string" ? priority : "").toLowerCase().replace(/^warn$/, "warning"),
  );
  const fields = [
    event_time ?? data.timestamp,
    hostname ?? data.hostname,
    application ?? data.app,
    pid,
    msgid,
    structured,
  ].map((value) => (typeof value === "string" && value !== "-" ? value : null));
  return {
    line,
    parsed: [
      number <= 191 ? number % 8 : level,
      number <= 191 ? Math.floor(number / 8) : -1,
      ...fields,
      message,
    ],
  };
}
