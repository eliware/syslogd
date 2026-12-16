import registerDashboardRoutes from "../dashboard/routes.mjs";
import registerApiExampleRoutes from "../api-example/routes.mjs";
import registerWebRoutes from "../http.mjs";
import createWebServer from "../server.mjs";
import createShutdownHook from "../shutdown.mjs";
import registerStatusRoutes from "../status-routes.mjs";
import registerNotFoundHandler from "../not-found.mjs";
import validateAssetRoots from "../asset/root-validation.mjs";
import validateApplicationConfig from "../config/validation.mjs";

export const applicationDependencies = {
  registerDashboardRoutes,
  validateAssetRoots,
  validateConfig: validateApplicationConfig,
  createServer: createWebServer,
  registerWebRoutes,
  registerApiExampleRoutes,
  registerNotFoundHandler,
  createShutdownHook,
  registerStatusRoutes,
};
