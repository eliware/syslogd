import createAssetRequestHandler from "./asset/request-handler.mjs";
import createAssetMethodHandler from "./asset/method-handler.mjs";
import registerAssetRoutes from "./asset/routes.mjs";

export default function registerWebRoutes(server, options) {
  const handleAssetRoute = createAssetMethodHandler(createAssetRequestHandler(options));

  registerAssetRoutes(server, handleAssetRoute);
}
