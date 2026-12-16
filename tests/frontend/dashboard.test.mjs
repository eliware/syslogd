import { expect, jest, test } from "@jest/globals";
import start from "../../src/frontend/dashboard.mjs";
import dom from "../../test-fixtures/dom.mjs";
function setup() {
  const { doc, win, row, get } = dom();
  let stream, paint, tick;
  const browser = {
    ...Object.fromEntries(["FormData", "Option", "localStorage", "Blob"].map((k) => [k, win[k]])),
    location: { assign: jest.fn() },
    URL: { createObjectURL: () => "#", revokeObjectURL: jest.fn() },
    fetch: jest.fn(),
    EventSource: function () {
      stream = this;
      this.close = jest.fn();
    },
    addEventListener: win.addEventListener.bind(win),
    setInterval: (f) => {
      tick = f;
    },
    clearInterval: jest.fn(),
    cancelAnimationFrame: jest.fn(),
    requestAnimationFrame: (f) => {
      paint = f;
      return 1;
    },
  };
  win.HTMLAnchorElement.prototype.click = jest.fn();
  const page = { ok: true, json: async () => ({ rows: [row], previous: "prev", live: "next" }) };
  return {
    doc,
    win,
    browser,
    row,
    get,
    page,
    stream: () => stream,
    paint: () => paint(),
    tick: () => tick(),
  };
}

test("loads earlier messages using the history button", async () => {
  const { doc, browser, get, page } = setup();
  browser.fetch.mockResolvedValueOnce(page).mockResolvedValueOnce({
    ok: true,
    json: async () => ({ rows: [], previous: null }),
  });
  await start(doc, browser);
  expect(get("older").hidden).toBe(false);
  get("older").click();
  await Promise.resolve();
  await Promise.resolve();
  expect(browser.fetch.mock.calls[1][0]).toContain("before=prev");
  expect(get("older").hidden).toBe(true);
  get("older").click();
});
test("streams, pauses, paginates and bounds live history", async () => {
  const { doc, win, browser, row, get, page, stream, paint, tick } = setup();
  browser.fetch.mockResolvedValue(page);
  const pending = start(doc, browser);
  get("pause").click();
  await pending;
  stream().onopen();
  stream().onerror();
  stream().readyState = 2;
  stream().onerror();
  get("pause").click();
  get("pause").click();
  const send = (i) => stream().onmessage({ data: JSON.stringify({ ...row, cursor: String(i) }) });
  send(1);
  for (let i = 2; i <= 5001; i++) send(i);
  paint();
  tick();
  expect(doc.querySelector("[data-count]").textContent).toBe("5000 messages");
  const viewport = doc.querySelector("[data-viewport]");
  Object.defineProperty(viewport, "scrollHeight", { value: 400 });
  viewport.scrollTop = 5;
  viewport.onscroll();
  send(5002);
  paint();
  expect(get("jump").textContent).toContain("new");
  viewport.scrollTop = 0;
  viewport.onscroll();
  await Promise.resolve();
  await Promise.resolve();
  doc.querySelector("[data-bottom]").click();
  viewport.onscroll();
  get("export").click();
  win.dispatchEvent(new win.Event("pagehide"));
});
test("handles failed and stale pages", async () => {
  const { doc, browser, get, page } = setup();
  browser.fetch
    .mockResolvedValueOnce({ status: 401 })
    .mockResolvedValueOnce({ ok: false })
    .mockResolvedValueOnce(page)
    .mockRejectedValueOnce(Error())
    .mockResolvedValue(page);
  await start(doc, browser);
  expect(browser.location.assign).toHaveBeenCalled();
  get("filters").reset();
  await Promise.resolve();
  get("filters").reset();
  get("filters").reset();
  get("filters").reset();
  await Promise.resolve();
  await Promise.resolve();
});
