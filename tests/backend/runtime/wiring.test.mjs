import { expect, test } from "@jest/globals";
import { createLogger, registerHandlers, registerSignals } from "@eliware/common";
import { applicationDependencies } from "../../../src/backend/runtime/application-wiring.mjs";
import { runtimeDependencies } from "../../../src/backend/runtime/wiring.mjs";

test("assembles the production application dependencies", () => {
  expect(runtimeDependencies).toEqual({
    loadConfig: expect.any(Function),
    createLogger,
    registerHandlers,
    registerSignals,
    createDatabase: expect.any(Function),
    createCollector: expect.any(Function),
    ...applicationDependencies,
    resolve: expect.any(Function),
  });
});
