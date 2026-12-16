export default function createShutdownHook({ server, collector, database, readiness, log }) {
  let shutdownPromise;

  return function shutdown() {
    if (shutdownPromise) return shutdownPromise;

    readiness.ready = false;
    shutdownPromise = Promise.resolve()
      .then(async () => {
        try {
          await server.close();
        } finally {
          try {
            await collector.stop();
          } finally {
            await database.close();
          }
        }
      })
      .then(() => {
        log.info("Web application stopped");
      })
      .finally(() => {
        shutdownPromise = undefined;
      });

    return shutdownPromise;
  };
}
