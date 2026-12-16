import createReadiness from "./readiness.mjs";

export default async function startWebApplication(dependencies) {
  const {
    tcpEndpoint,
    logLevel,
    collector: collectorConfig,
  } = dependencies.validateConfig(dependencies.loadConfig());
  const assetRoots = {
    publicRoot: dependencies.resolve("public"),
    buildRoot: dependencies.resolve("dist"),
  };
  await dependencies.validateAssetRoots(assetRoots);
  const log = dependencies.createLogger({ level: logLevel });
  dependencies.registerHandlers({ log });
  const server = dependencies.createServer();
  const database = dependencies.createDatabase(collectorConfig.database);
  const collector = dependencies.createCollector({ database, port: collectorConfig.port, log });
  dependencies.registerDashboardRoutes(server, database);
  dependencies.registerWebRoutes(server, assetRoots);
  dependencies.registerApiExampleRoutes(server);
  const readiness = createReadiness({ database, collector });
  dependencies.registerStatusRoutes(server, readiness);
  dependencies.registerNotFoundHandler(server);
  const shutdownHook = dependencies.createShutdownHook({
    server,
    collector,
    database,
    readiness,
    log,
  });
  const signalRegistration = dependencies.registerSignals({ log, shutdownHook });
  try {
    await server.listen({ port: tcpEndpoint, host: "0.0.0.0" });
    readiness.ready = true;
    await collector.start();
  } catch (startupError) {
    readiness.ready = false;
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
  log.info(`Web application accepts connections on TCP endpoint ${tcpEndpoint}`);
  return server;
}
