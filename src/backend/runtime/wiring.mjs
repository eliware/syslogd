import { resolve } from "node:path";
import { createLogger, registerHandlers, registerSignals } from "@eliware/common";
import loadRuntimeConfig from "./config.mjs";
import { applicationDependencies } from "./application-wiring.mjs";
import createSyslogDatabase from "../syslog/database.mjs";
import createSyslogCollector from "../syslog/collector.mjs";

export const runtimeDependencies = {
  loadConfig: loadRuntimeConfig,
  createLogger,
  registerHandlers,
  registerSignals,
  createDatabase: createSyslogDatabase,
  createCollector: createSyslogCollector,
  ...applicationDependencies,
  resolve,
};
