export default function startDashboard(document, browser) {
  const viewport = document.querySelector("[data-viewport]");
  if (!viewport) return;
  const rows = document.querySelector("[data-rows]");
  const historyStatus = document.querySelector("[data-history-status]");
  const streamStatus = document.querySelector("[data-stream-status]");
  const statusText = document.querySelector("[data-status-text]");
  const count = document.querySelector("[data-count]");
  const seen = new Set();
  let previous;
  let loading = false;

  function updateCount() {
    count.textContent = `${seen.size} messages`;
  }

  function atBottom() {
    return viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight <= 24;
  }

  function addRows(messages, prepend) {
    const fragment = document.createDocumentFragment();
    for (const message of messages) {
      if (seen.has(message.cursor)) continue;
      seen.add(message.cursor);
      const row = document.createElement("div");
      row.className = "log-row";
      for (const [className, value] of [
        ["log-time", new Date(message.received_at).toLocaleString()],
        ["log-source", `${message.remote_address} · ${message.transport.toUpperCase()}`],
        ["log-message", message.raw_line],
      ]) {
        const cell = document.createElement("span");
        cell.className = className;
        cell.textContent = value;
        row.append(cell);
      }
      fragment.append(row);
    }
    if (prepend) rows.prepend(fragment);
    else rows.append(fragment);
    updateCount();
  }

  async function loadPrevious() {
    if (!previous || loading) return;
    loading = true;
    historyStatus.textContent = "Loading earlier messages.";
    try {
      const response = await browser.fetch(`/api/logs?before=${encodeURIComponent(previous)}`);
      if (!response.ok) throw new Error("History unavailable");
      const page = await response.json();
      const height = viewport.scrollHeight;
      const top = viewport.scrollTop;
      addRows(page.rows, true);
      previous = page.previous;
      viewport.scrollTop = top + viewport.scrollHeight - height;
      historyStatus.textContent = previous ? "" : "Beginning of history.";
    } catch {
      historyStatus.textContent = "Could not load earlier messages. Return to the top to retry.";
    } finally {
      loading = false;
    }
  }

  async function start() {
    try {
      const response = await browser.fetch("/api/logs");
      if (response.status === 401) {
        browser.location.assign("/auth/login");
        return;
      }
      if (!response.ok) throw new Error("History unavailable");
      const page = await response.json();
      addRows(page.rows, false);
      previous = page.previous;
      historyStatus.textContent = page.rows.length ? "" : "No messages yet.";
      viewport.scrollTop = viewport.scrollHeight;
      const stream = new browser.EventSource(
        `/api/logs/live?cursor=${encodeURIComponent(page.live)}`,
      );
      stream.onopen = () => {
        streamStatus.dataset.connected = "true";
        statusText.textContent = "Live";
      };
      stream.onerror = () => {
        streamStatus.dataset.connected = "false";
        statusText.textContent = "Reconnecting";
        if (stream.readyState === 2) statusText.textContent = "Connection closed. Sign in again.";
      };
      stream.onmessage = (event) => {
        const follow = atBottom();
        addRows([JSON.parse(event.data)], false);
        if (!previous && seen.size === 1) historyStatus.textContent = "";
        if (follow) viewport.scrollTop = viewport.scrollHeight;
      };
      browser.addEventListener("pagehide", () => stream.close(), { once: true });
    } catch {
      historyStatus.textContent = "Could not load messages. Refresh to retry.";
      statusText.textContent = "Offline";
    }
  }

  viewport.addEventListener("scroll", () => {
    if (viewport.scrollTop <= 1) void loadPrevious();
  });
  document.querySelector("[data-bottom]").addEventListener("click", () => {
    viewport.scrollTop = viewport.scrollHeight;
  });
  return start();
}
