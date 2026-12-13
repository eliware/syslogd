export default function createShutdownHook({ server, log }) {
  let shutdownPromise;

  return function shutdown() {
    if (shutdownPromise) return shutdownPromise;

    shutdownPromise = Promise.resolve()
      .then(() => server.close())
      .then(() => {
        log.info("Web application stopped");
      })
      .finally(() => {
        shutdownPromise = undefined;
      });

    return shutdownPromise;
  };
}
