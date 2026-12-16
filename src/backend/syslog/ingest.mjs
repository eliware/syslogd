import { createPolicy, defaultPolicy, redactText, redactValue } from "@eliware/common/redact";

const policy = createPolicy({
  keys: [
    ...defaultPolicy.keys,
    "api_key",
    "access_token",
    "refresh_token",
    "refreshToken",
    "id_token",
    "client_secret",
    "private_key",
    "access_key",
    "session_id",
    "set_cookie",
    "x-api-key",
    "secret_access_key",
    "aws_secret_access_key",
  ],
});
function clean(input) {
  const start = input.search(/\{|(?<!\S)\[(?=\s*["{\d[])/);
  if (start < 0) return redactText(input);
  try {
    const safe = redactValue(JSON.parse(input.slice(start)), policy);
    return (
      redactText(input.slice(0, start)) +
      JSON.stringify(safe, (_, value) => (typeof value === "string" ? redactText(value) : value))
    );
  } catch {
    return redactText(
      input.replace(
        /("(?:[\w-]*(?:password|token|secret|authorization|cookie|key|credential|signature|passphrase|passwd))"\s*:)[\s\S]*/gi,
        '$1"[REDACTED]"',
      ),
    );
  }
}

export default function ingest(input) {
  const line = clean(input);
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
