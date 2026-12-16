import { parseArgs } from "node:util";
const keys = {
  host: "hostname",
  app: "application",
  search: "q",
  exclude: "exclude",
  source: "remote_address",
  facility: "facility",
  transport: "transport",
};
const names = [
  "unknown",
  "emergency",
  "alert",
  "critical",
  "error",
  "warning",
  "notice",
  "info",
  "debug",
];
export default function options(args) {
  const strings = Object.fromEntries(
    [...Object.keys(keys), "severity", "since", "limit"].map((key) => [key, { type: "string" }]),
  );
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      ...strings,
      follow: { type: "boolean", short: "f" },
      json: { type: "boolean" },
      help: { type: "boolean", short: "h" },
      version: { type: "boolean", short: "v" },
    },
  });
  if (values.version) return { version: true };
  if (values.help || !args.length) return { help: true };
  if (positionals.length !== 1 || positionals[0] !== "logs") throw Error();
  const limit = Number(values.limit ?? 100);
  if (!Number.isInteger(limit) || limit < 1 || limit > 10000) throw Error();
  const params = new URLSearchParams();
  for (const [key, field] of Object.entries(keys)) if (values[key]) params.set(field, values[key]);
  if (values.severity !== undefined) {
    const codes = values.severity
      .toLowerCase()
      .split(",")
      .map((name) => {
        if (/^[0-7]$/.test(name)) return Number(name);
        const index = names.indexOf(name);
        if (index < 0) throw Error();
        return index - 1;
      });
    params.set("severity", codes.join(","));
  }
  if (values.since !== undefined) {
    const match = /^([1-9]\d{0,5})([mhd])$/.exec(values.since);
    if (!match) throw Error();
    params.set("minutes", Number(match[1]) * { m: 1, h: 60, d: 1440 }[match[2]]);
  }
  if (values.transport && !["tcp", "udp"].includes(values.transport)) throw Error();
  if (values.facility && !/^(?:[0-9]|1[0-9]|2[0-3])$/.test(values.facility)) throw Error();
  return { params, limit, json: values.json, follow: values.follow };
}
