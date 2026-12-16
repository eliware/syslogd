import registerDashboardRoutes from "../../../src/backend/dashboard/routes.mjs";
import { expect, test } from "@jest/globals";
import registerApiExampleRoutes from "../../../src/backend/api-example/routes.mjs";
import registerWebRoutes from "../../../src/backend/http.mjs";
import { applicationDependencies } from "../../../src/backend/runtime/application-wiring.mjs";
import createWebServer from "../../../src/backend/server.mjs";
import createShutdownHook from "../../../src/backend/shutdown.mjs";
import registerStatusRoutes from "../../../src/backend/status-routes.mjs";
import registerNotFoundHandler from "../../../src/backend/not-found.mjs";
import validateAssetRoots from "../../../src/backend/asset/root-validation.mjs";
import validateApplicationConfig from "../../../src/backend/config/validation.mjs";

test("composes the production application dependencies", () => {
  expect(applicationDependencies).toEqual({
    validateAssetRoots,
    validateConfig: validateApplicationConfig,
    createServer: createWebServer,
    registerDashboardRoutes,
    registerWebRoutes,
    registerApiExampleRoutes,
    registerNotFoundHandler,
    createShutdownHook,
    registerStatusRoutes,
  });
});
