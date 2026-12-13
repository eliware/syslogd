#!/usr/bin/env node
import puppeteer from "puppeteer";
import writePwaAuditReport from "../src/backend/pwa-audit/report.mjs";

const baseUrl = new URL("/", process.env.WEB_URL ?? "http://127.0.0.1:1090/");
const checks = [];
const browser = await puppeteer.launch({ headless: true });

function record(name, passed, detail = "") {
  checks.push({ name, passed, detail });
}

try {
  const page = await browser.newPage();
  const response = await page.goto(baseUrl.href, { waitUntil: "networkidle0" });
  record("App page loads", response?.ok() === true);

  const manifest = await page.evaluate(async () => {
    const link = document.querySelector('link[rel="manifest"]');
    if (!link) return null;
    const response = await fetch(link.href);
    return response.ok ? response.json() : null;
  });
  record("Manifest loads", Boolean(manifest));
  record(
    "Manifest has an install layout",
    manifest?.display === "standalone" && Boolean(manifest.name) && Boolean(manifest.start_url),
  );

  const manifestAssets = await page.evaluate(async (appManifest) => {
    if (!appManifest) return [];
    const icons = Array.isArray(appManifest.icons) ? appManifest.icons : [];
    const screenshots = Array.isArray(appManifest.screenshots) ? appManifest.screenshots : [];
    const assets = [...icons, ...screenshots].filter(
      (asset) => asset && typeof asset.src === "string",
    );
    return Promise.all(
      assets.map(async (asset) => {
        const response = await fetch(asset.src);
        if (!response.ok) return { ...asset, loads: false };
        if (!asset.sizes || asset.sizes === "any") return { ...asset, loads: true };
        const image = await createImageBitmap(await response.blob());
        return { ...asset, loads: true, width: image.width, height: image.height };
      }),
    );
  }, manifest);
  record(
    "Manifest images load",
    manifestAssets.length > 0 && manifestAssets.every((asset) => asset.loads),
  );
  record(
    "Manifest has install icons",
    manifestAssets.some(
      (asset) => asset.sizes === "192x192" && asset.width === 192 && asset.height === 192,
    ) &&
      manifestAssets.some(
        (asset) => asset.sizes === "512x512" && asset.width === 512 && asset.height === 512,
      ),
  );
  record(
    "Manifest has a maskable icon",
    manifestAssets.some((asset) => asset.purpose?.includes("maskable") && asset.width === 512),
  );
  record(
    "Manifest has desktop and mobile previews",
    manifestAssets.some((asset) => asset.form_factor === "wide") &&
      manifestAssets.some((asset) => asset.form_factor === "narrow"),
  );

  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload({ waitUntil: "networkidle0" });
  const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
  record("Offline worker controls the app", controlled);
  await page.setOfflineMode(true);
  const offlineResponse = await page.reload({ waitUntil: "domcontentloaded" });
  const appShellLoadedOffline = await page.evaluate(() => {
    const heading = document.querySelector("#hero-title")?.textContent ?? "";
    const starterTitle = document.querySelector("#starter-title")?.textContent ?? "";
    return heading.includes("A strong foundation.") && starterTitle === "Everything in its place.";
  });
  record("App shell loads offline", offlineResponse?.ok() === true && appShellLoadedOffline);
} catch (error) {
  record("PWA audit run", false, error.message);
} finally {
  await browser.close();
}

writePwaAuditReport(checks);
