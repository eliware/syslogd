import assert from "node:assert/strict";
import puppeteer from "puppeteer";
import startDashboardFixture from "../test-fixtures/dashboard-server.mjs";

const fixture = await startDashboardFixture();
let browser;
try {
  browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(fixture.url, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    () => document.querySelector("[data-status-text]").textContent === "Live",
  );
  await page.waitForFunction(
    () => document.querySelector("[data-count]").textContent === "100 messages",
  );
  const bottom = await page.$eval(
    "[data-viewport]",
    (element) => element.scrollHeight - element.scrollTop - element.clientHeight,
  );
  assert.ok(bottom <= 2);
  await page.$eval("[data-viewport]", (element) => {
    element.scrollTop = 0;
  });
  await page.waitForFunction(
    () => document.querySelector("[data-count]").textContent === "200 messages",
  );
  const beforeLive = await page.$eval("[data-viewport]", (element) => element.scrollTop);
  fixture.send(201);
  await page.waitForFunction(
    () => document.querySelector("[data-count]").textContent === "201 messages",
  );
  const top = await page.$eval("[data-viewport]", (element) => element.scrollTop);
  assert.ok(Math.abs(top - beforeLive) <= 2);
  await page.click("[data-bottom]");
  fixture.send(202);
  await page.waitForFunction(
    () => document.querySelector("[data-count]").textContent === "202 messages",
  );
  const followed = await page.$eval(
    "[data-viewport]",
    (element) => element.scrollHeight - element.scrollTop - element.clientHeight,
  );
  assert.ok(followed <= 2);
  await page.setViewport({ width: 1440, height: 900 });
  assert.deepEqual(errors, []);
  console.log("Dashboard browser checks passed.");
} finally {
  if (browser) await browser.close();
  await fixture.close();
}
