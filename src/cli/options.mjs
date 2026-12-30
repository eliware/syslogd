import filterOptions from "./filter-options.mjs";
import buildFilters from "./filters.mjs";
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
  const { severity, minutes } = filterOptions(values);
  const params = buildFilters(values, keys, severity, minutes);
  return { params, limit, json: values.json, follow: values.follow };
}
