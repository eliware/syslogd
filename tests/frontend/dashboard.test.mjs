import { expect, jest, test } from "@jest/globals";
import startDashboard from "../../src/frontend/dashboard.mjs";

function setup() {
  const listeners = {};
  const viewport = {
    scrollHeight: 500,
    scrollTop: 0,
    clientHeight: 100,
    addEventListener: (name, callback) => {
      listeners[name] = callback;
    },
  };
  const rows = { append: jest.fn(), prepend: jest.fn() };
  const history = {};
  const status = {};
  const streamStatus = { dataset: {} };
  const count = {};
  const bottom = {
    addEventListener: (name, callback) => {
      listeners[name] = callback;
    },
  };
  const elements = {
    "[data-viewport]": viewport,
    "[data-rows]": rows,
    "[data-history-status]": history,
    "[data-stream-status]": streamStatus,
    "[data-status-text]": status,
    "[data-count]": count,
    "[data-bottom]": bottom,
  };
  function element() {
    return { append: jest.fn() };
  }
  const document = {
    querySelector: (selector) => elements[selector],
    createDocumentFragment: element,
    createElement: element,
  };
  const stream = { close: jest.fn(), readyState: 0 };
  const browser = {
    fetch: jest.fn(),
    EventSource: jest.fn(function () {
      return stream;
    }),
    location: { assign: jest.fn() },
    addEventListener: (name, callback) => {
      listeners[name] = callback;
    },
  };
  return {
    document,
    browser,
    viewport,
    rows,
    history,
    status,
    streamStatus,
    count,
    stream,
    listeners,
  };
}

function message(cursor) {
  return {
    cursor,
    received_at: "2026-12-16T12:00:00Z",
    remote_address: "127.0.0.1",
    transport: "udp",
    raw_line: "test",
  };
}

function response(page) {
  return { ok: true, status: 200, json: async () => page };
}
async function flush() {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

test("follows live messages and loads earlier history without moving the reader", async () => {
  const app = setup();
  const {
    document,
    browser,
    viewport,
    rows,
    history,
    status,
    streamStatus,
    count,
    stream,
    listeners,
  } = app;
  browser.fetch.mockResolvedValueOnce(response({ rows: [message("1")], previous: "1", live: "1" }));
  await startDashboard(document, browser);
  expect(viewport.scrollTop).toBe(500);
  expect(count.textContent).toBe("1 messages");
  stream.onopen();
  expect(status.textContent).toBe("Live");
  expect(streamStatus.dataset.connected).toBe("true");
  viewport.scrollTop = 400;
  stream.onmessage({ data: JSON.stringify(message("2")) });
  expect(viewport.scrollTop).toBe(500);
  stream.onmessage({ data: JSON.stringify(message("2")) });
  expect(count.textContent).toBe("2 messages");
  viewport.scrollTop = 100;
  stream.onmessage({ data: JSON.stringify(message("3")) });
  expect(viewport.scrollTop).toBe(100);
  viewport.scrollTop = 0;
  browser.fetch.mockResolvedValueOnce({ ok: false });
  listeners.scroll();
  listeners.scroll();
  await flush();
  expect(history.textContent).toContain("Could not load");
  browser.fetch.mockResolvedValueOnce(response({ rows: [message("0")], previous: "older" }));
  rows.prepend.mockImplementation(() => {
    viewport.scrollHeight += 50;
  });
  listeners.scroll();
  await flush();
  expect(viewport.scrollTop).toBe(50);
  expect(history.textContent).toBe("");
  expect(count.textContent).toBe("4 messages");
  listeners.click();
  expect(viewport.scrollTop).toBe(viewport.scrollHeight);
  stream.onerror();
  expect(status.textContent).toBe("Reconnecting");
  stream.readyState = 2;
  stream.onerror();
  expect(status.textContent).toContain("Sign in");
  browser.fetch.mockResolvedValueOnce(response({ rows: [], previous: null }));
  viewport.scrollTop = 0;
  listeners.scroll();
  await flush();
  expect(history.textContent).toBe("Beginning of history.");
  listeners.pagehide();
  expect(stream.close).toHaveBeenCalled();
  listeners.scroll();
});

test("shows the empty state and clears it on the first message", async () => {
  const { document, browser, history, stream } = setup();
  browser.fetch.mockResolvedValueOnce(response({ rows: [], previous: null, live: "0" }));
  await startDashboard(document, browser);
  expect(history.textContent).toBe("No messages yet.");
  stream.onmessage({ data: JSON.stringify(message("1")) });
  expect(history.textContent).toBe("");
});

test("redirects expired sessions and reports failed requests", async () => {
  const first = setup();
  first.browser.fetch.mockResolvedValueOnce({ status: 401 });
  await startDashboard(first.document, first.browser);
  expect(first.browser.location.assign).toHaveBeenCalledWith("/auth/login");
  const second = setup();
  second.browser.fetch.mockResolvedValueOnce({ ok: false });
  await startDashboard(second.document, second.browser);
  expect(second.status.textContent).toBe("Offline");
  expect(startDashboard({ querySelector: () => null }, {})).toBeUndefined();
});
