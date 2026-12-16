import { mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import puppeteer from "puppeteer";
import startDashboardFixture from "../test-fixtures/dashboard-server.mjs";

const fixture = process.env.WEB_URL ? null : await startDashboardFixture();
const url = process.env.WEB_URL ?? fixture.url;

function run(args, environment = process.env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { stdio: "inherit", env: environment });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error("Browser audit failed.")),
    );
  });
}

try {
  await mkdir("artifacts", { recursive: true });
  await run(
    [
      "node_modules/lighthouse/cli/index.js",
      url,
      "--only-categories=performance,best-practices,seo,accessibility",
      "--output=json",
      "--output-path=artifacts/lighthouse.json",
      "--chrome-flags=--headless",
    ],
    { ...process.env, CHROME_PATH: puppeteer.executablePath() },
  );
  await run(["bin/pwa-audit.mjs"], { ...process.env, WEB_URL: url });
} finally {
  if (fixture) await fixture.close();
}
