import parseStructuredMessage from "./structured.mjs";

export default function parseMessage(line) {
  const pri = /^<(\d{1,3})>/.exec(line);
  const number = Number(pri?.[1]);
  const body = line.replace(/^<\d{1,3}>/, "");
  const modern = /^\d{1,3} (\S+) (\S+) (\S+) (\S+) (\S+) (-|(?:\[(?:\\.|[^\]\\])*\])+)(?: |$)/.exec(
    body,
  );
  const classic = /^([A-Z][a-z]{2} +\d{1,2} \d\d:\d\d:\d\d) (\S+) ([^\s:]+?)(?:\[(\d+)\])?: */.exec(
    body,
  );
  const [header, eventTime, hostname, application, pid, msgid, structured] = modern ??
    classic ?? [""];
  const message = body.slice(header.length);
  const data = parseStructuredMessage(message);
  const fields = [
    eventTime ?? data.timestamp,
    hostname ?? data.hostname,
    application ?? data.application,
    pid,
    msgid,
    structured,
  ].map((value) => (typeof value === "string" && value !== "-" ? value : null));
  return [
    number <= 191 ? number % 8 : (data.severity ?? -1),
    number <= 191 ? Math.floor(number / 8) : -1,
    ...fields,
    message,
  ];
}
