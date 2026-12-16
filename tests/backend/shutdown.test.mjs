import { expect, jest, test } from "@jest/globals";
import createShutdownHook from "../../src/backend/shutdown.mjs";

function createResources() {
  return {
    collector: { stop: jest.fn().mockResolvedValue(undefined) },
    database: { close: jest.fn().mockResolvedValue(undefined) },
    readiness: { ready: true },
  };
}

test("closes the server and logs on each completed shutdown", async () => {
  const server = { close: jest.fn().mockResolvedValue(undefined) };
  const log = { info: jest.fn() };
  const resources = createResources();
  const shutdown = createShutdownHook({ server, log, ...resources });

  await shutdown();
  await shutdown();

  expect(server.close).toHaveBeenCalledTimes(2);
  expect(log.info).toHaveBeenCalledTimes(2);
  expect(log.info).toHaveBeenCalledWith("Web application stopped");
  expect(resources.collector.stop).toHaveBeenCalledTimes(2);
  expect(resources.database.close).toHaveBeenCalledTimes(2);
  expect(resources.readiness.ready).toBe(false);
});

test("retries shutdown after the server close fails", async () => {
  const error = new Error("close failed");
  const server = {
    close: jest.fn().mockRejectedValueOnce(error).mockResolvedValueOnce(undefined),
  };
  const log = { info: jest.fn() };
  const shutdown = createShutdownHook({ server, log, ...createResources() });

  await expect(shutdown()).rejects.toBe(error);
  await shutdown();
  await shutdown();

  expect(server.close).toHaveBeenCalledTimes(3);
  expect(log.info).toHaveBeenCalledTimes(2);
});

test("shares an in-flight server close", async () => {
  let finishClose;
  const closePromise = new Promise((resolve) => {
    finishClose = resolve;
  });
  const server = { close: jest.fn(() => closePromise) };
  const log = { info: jest.fn() };
  const shutdown = createShutdownHook({ server, log, ...createResources() });

  const firstShutdown = shutdown();
  const secondShutdown = shutdown();
  await Promise.resolve();
  expect(server.close).toHaveBeenCalledTimes(1);

  finishClose();
  await Promise.all([firstShutdown, secondShutdown]);

  expect(log.info).toHaveBeenCalledTimes(1);
});
