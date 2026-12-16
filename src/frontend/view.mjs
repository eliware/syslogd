import createDetails from "./details.mjs";
export default function createView(doc, win, levels, select) {
  const get = (id) => doc.getElementById(id);
  const viewport = doc.querySelector("[data-viewport]");
  const list = doc.querySelector("[data-rows]");
  const open = createDetails(doc, win);
  let height,
    items = [],
    search;
  function cell(tag, value) {
    const el = doc.createElement(tag);
    el.textContent = value;
    el.title = value;
    return el;
  }
  function paint() {
    list.replaceChildren();
    const first = Math.max(0, Math.floor(viewport.scrollTop / height) - 6);
    for (
      let i = first;
      i < Math.min(items.length, first + Math.ceil(viewport.clientHeight / height) + 14);
      i++
    ) {
      const { row, n } = items[i];
      const el = doc.createElement("div");
      el.className = "grid record";
      el.style.top = i * height + "px";
      const [level, color] = levels[row.severity + 1];
      el.style.setProperty("--tone", color);
      const time = cell(
        "time",
        (row.event_time ?? row.received_at).replace(/^\d{4}-\d{2}-\d{2}T/, ""),
      );
      time.title = (row.event_time ?? "") + " · Received " + row.received_at;
      el.append(time, cell("b", level));
      for (const [key, value] of [
        ["hostname", row.hostname],
        ["application", row.application],
      ]) {
        const label = cell("button", value ?? (key === "hostname" ? row.remote_address : "—"));
        label.disabled = !value && key === "application";
        label.onclick = () => select(value ? key : "remote_address", value ?? row.remote_address);
        el.append(label);
      }
      const text = (n > 1 ? "×" + n + "  " : "") + row.message;
      const button = cell("button", text);
      const at = text.toLowerCase().indexOf(search.toLowerCase());
      if (search && at >= 0)
        button.replaceChildren(
          text.slice(0, at),
          cell("mark", text.slice(at, at + search.length)),
          text.slice(at + search.length),
        );
      button.onclick = () => open(row);
      el.append(button);
      list.append(el);
    }
  }
  function update(rows, q) {
    get("export").onclick = () => {
      const link = doc.createElement("a");
      link.href = win.URL.createObjectURL(
        new win.Blob([JSON.stringify(rows)], { type: "application/json" }),
      );
      link.download = "syslog.json";
      link.click();
      win.URL.revokeObjectURL(link.href);
    };
    search = q;
    items = [];
    for (const row of rows) {
      const prior = items.at(-1);
      if (
        get("fold").checked &&
        prior &&
        prior.row.raw_line === row.raw_line &&
        prior.row.remote_address === row.remote_address
      )
        prior.n++;
      else items.push({ row, n: 1 });
    }
    height = (win.innerWidth <= 850 ? 68 : 44) + (get("compact").checked ? -10 : 0);
    doc.body.style.setProperty("--row", height + "px");
    doc.body.style.setProperty("--size", get("size").value + "px");
    list.style.height = items.length * height + "px";
    paint();
  }
  return { paint, update, viewport };
}
