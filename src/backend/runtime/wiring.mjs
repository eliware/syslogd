import { resolve } from "node:path";
import { createLogger, registerHandlers, registerSignals } from "@eliware/common";
import loadRuntimeConfig from "./config.mjs";
import { applicationDependencies } from "./application-wiring.mjs";

export const runtimeDependencies = {
  loadConfig: loadRuntimeConfig,
  createLogger,
  registerHandlers,
  registerSignals,
  ...applicationDependencies,
  resolve,
};
