import { expect, jest, test } from "@jest/globals";
import createReadiness from "../../src/backend/readiness.mjs";

test("requires the web server, collector, and database", async () => {
  const database = { check: jest.fn().mockResolvedValue(undefined) };
  const collector = { isReady: jest.fn(() => false) };
  const readiness = createReadiness({ database, collector });
  expect(await readiness.check()).toBe(false);
  readiness.ready = true;
  expect(await readiness.check()).toBe(false);
  collector.isReady.mockReturnValue(true);
  expect(await readiness.check()).toBe(true);
  database.check.mockRejectedValue(new Error("offline"));
  expect(await readiness.check()).toBe(false);
});
