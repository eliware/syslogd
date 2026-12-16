import createView from "./view.mjs";
import filters from "./filters.mjs";
import timeline from "./timeline.mjs";
import levels from "./levels.mjs";
export default function startDashboard(doc, win) {
  const get = (id) => doc.getElementById(id);
  const status = doc.querySelector("[data-status-text]");
  const note = doc.querySelector("[data-history-status]");
  const controls = filters(doc, win, levels, run);
  const chart = timeline(doc, controls.range);
  const { viewport, paint, update } = createView(doc, win, levels, controls.select);
  let rows = [],
    paused = false,
    unread = 0,
    version = 0,
    rate = 0;
  let params, previous, stream, loading, last, frame;
  const seen = new Set();
  function bottom() {
    return viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop <= 2;
  }
  function jump() {
    unread = 0;
    get("jump").textContent = "Jump to latest";
    viewport.scrollTop = viewport.scrollHeight;
    paint();
  }
  function render() {
    update(rows, params.get("q") ?? "");
    chart(rows, levels);
    doc.querySelector("[data-count]").textContent = rows.length + " messages";
    note.textContent = rows.length ? "" : "No matching messages.";
  }
  function state(text) {
    status.textContent = text;
    doc.querySelector("[data-stream-status]").dataset.connected = String(text === "Live");
  }
  function connect() {
    stream = new win.EventSource("/api/logs/live?" + params + "&cursor=" + last);
    stream.onopen = () => state("Live");
    stream.onerror = () => {
      state("Reconnecting");
      if (stream.readyState === 2) win.location.assign("/auth/login");
    };
    stream.onmessage = (e) => {
      const row = JSON.parse(e.data);
      if (seen.has(row.cursor)) return;
      seen.add(row.cursor);
      rows.push(row);
      last = row.cursor;
      rate++;
      unread++;
      if (!frame)
        frame = win.requestAnimationFrame(() => {
          frame = 0;
          const follow = bottom();
          if (rows.length > 5000 && follow) {
            for (const old of rows.splice(0, rows.length - 5000)) seen.delete(old.cursor);
            previous = rows[0].cursor;
          }
          render();
          if (follow) jump();
          else get("jump").textContent = unread + " new messages";
        });
    };
  }
  async function load(older) {
    const current = version;
    loading = true;
    try {
      const response = await win.fetch(
        "/api/logs?" + params + (older ? "&before=" + previous : ""),
      );
      if (response.status === 401) return win.location.assign("/auth/login");
      if (!response.ok) throw Error();
      const page = await response.json();
      if (current !== version) return;
      const height = viewport.scrollHeight,
        top = viewport.scrollTop;
      previous = page.previous;
      get("older").hidden = !previous;
      for (const row of page.rows) seen.add(row.cursor);
      rows.unshift(...page.rows);
      render();
      if (older) {
        viewport.scrollTop = top + viewport.scrollHeight - height;
        paint();
      } else {
        jump();
        last = page.live;
        connect();
      }
    } catch {
      if (current === version) note.textContent = "Cannot load messages. Try again.";
    } finally {
      if (current === version) loading = false;
    }
  }
  function run(query) {
    version++;
    stream?.close();
    win.cancelAnimationFrame(frame);
    frame = 0;
    last = null;
    previous = null;
    get("older").hidden = true;
    rows = [];
    seen.clear();
    params = query;
    paused = false;
    get("pause").textContent = "Pause";
    state("Connecting");
    render();
    note.textContent = "Loading messages.";
    return load(false);
  }
  viewport.onscroll = () => {
    paint();
    if (bottom()) {
      unread = 0;
      get("jump").textContent = "Jump to latest";
    }
    if (viewport.scrollTop <= 1 && previous && !loading) void load(true);
  };
  doc.querySelector("[data-bottom]").onclick = jump;
  get("older").onclick = () => {
    if (previous && !loading) void load(true);
  };
  get("pause").onclick = () => {
    if (!last) return;
    paused = !paused;
    get("pause").textContent = paused ? "Resume" : "Pause";
    if (paused) {
      stream.close();
      state("Paused");
    } else connect();
  };
  for (const id of ["fold", "compact", "size"]) get(id).oninput = render;
  win.addEventListener("resize", render);
  const tick = win.setInterval(() => {
    get("rate").textContent = rate + " msg/s";
    rate = 0;
  }, 1000);
  win.addEventListener("pagehide", () => {
    stream?.close();
    win.clearInterval(tick);
  });
  return run(new URLSearchParams());
}
