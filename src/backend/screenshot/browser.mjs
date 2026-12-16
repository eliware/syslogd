import puppeteer from "puppeteer";

export default async function capturePageScreenshot({ url, prepareTarget }) {
  const browser = await puppeteer.launch({ headless: true });

  try {
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-connected="true"]');
    const target = await prepareTarget();
    await page.screenshot({ path: target, fullPage: true });
    return target;
  } finally {
    await browser.close();
  }
}
