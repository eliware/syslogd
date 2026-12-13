export default async function startWebApplication(dependencies) {
  const { tcpEndpoint, logLevel } = dependencies.validateConfig(dependencies.loadConfig());
  const assetRoots = {
    publicRoot: dependencies.resolve("public"),
    buildRoot: dependencies.resolve("dist"),
  };
  await dependencies.validateAssetRoots(assetRoots);
  const log = dependencies.createLogger({ level: logLevel });
  dependencies.registerHandlers({ log });
  const server = dependencies.createServer();
  dependencies.registerWebRoutes(server, assetRoots);
  dependencies.registerApiExampleRoutes(server);
  const readiness = { ready: false };
  dependencies.registerStatusRoutes(server, readiness);
  dependencies.registerNotFoundHandler(server);
  const shutdownHook = dependencies.createShutdownHook({ server, log });
  const signalRegistration = dependencies.registerSignals({ log, shutdownHook });
  try {
    await server.listen({ port: tcpEndpoint, host: "0.0.0.0" });
  } catch (startupError) {
    let cleanupError;
    try {
      await shutdownHook();
    } catch (error) {
      cleanupError = error;
    } finally {
      signalRegistration.removeHandlers();
    }
    if (cleanupError) {
      throw new AggregateError(
        [startupError, cleanupError],
        "Application startup and cleanup both failed",
        { cause: startupError },
      );
    }
    throw startupError;
  }
  readiness.ready = true;
  log.info(`Web application accepts connections on TCP endpoint ${tcpEndpoint}`);
  return server;
}
