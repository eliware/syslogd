#!/usr/bin/env node
import { config } from "dotenv";
import { existsSync } from "node:fs";
import pkg from "../package.json" with { type: "json" };
import run from "../src/cli/run.mjs";
const local = new URL("../.env", import.meta.url);
config({
  quiet: true,
  path: process.env.SYSLOGD_ENV_PATH || (existsSync(local) ? local : "/eliware/syslogd/.env"),
});
process.exitCode = await run(
  process.argv.slice(2),
  process.env,
  pkg.version,
  console.log,
  console.error,
  fetch,
);
