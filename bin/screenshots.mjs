#!/usr/bin/env node
import captureScreenshot from "../src/backend/screenshots.mjs";
import startDashboardFixture from "../test-fixtures/dashboard-server.mjs";

const fixture = process.env.WEB_URL ? null : await startDashboardFixture();
try {
  await captureScreenshot({ url: fixture?.url });
} finally {
  if (fixture) await fixture.close();
}
