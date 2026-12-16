export default function filters(doc, win, levels, run) {
  const form = doc.getElementById("filters");
  const saved = doc.getElementById("saved");
  const field = (name) => form.elements.namedItem(name);
  const checks = levels.map(([name, color], i) => {
    const label = doc.createElement("label");
    label.style.color = color;
    const box = doc.createElement("input");
    box.type = "checkbox";
    box.value = i - 1;
    label.append(box, " " + name);
    doc.getElementById("levels").append(label);
    return box;
  });
  function values() {
    const params = new URLSearchParams();
    for (const [key, value] of new win.FormData(form)) {
      if (value) params.set(key, ["from", "until"].includes(key) ? Date.parse(value) : value);
    }
    const selected = checks.filter((box) => box.checked);
    if (selected.length) params.set("severity", selected.map((box) => box.value).join(","));
    return params;
  }
  function apply(params) {
    for (const element of form.elements) {
      if (!element.name) continue;
      let value = params.get(element.name) ?? "";
      if (value && element.type === "datetime-local") {
        const date = new Date(Number(value));
        value = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 23);
      }
      element.value = value;
    }
    for (const box of checks)
      box.checked = (params.get("severity") ?? "").split(",").includes(box.value);
    run(params);
  }
  for (const [id, severity] of [
    ["errors", "0,1,2,3"],
    ["warnings", "0,1,2,3,4"],
  ])
    doc.getElementById(id).onclick = () => {
      const params = values();
      params.set("severity", severity);
      apply(params);
    };
  field("minutes").onchange = () => {
    field("from").value = "";
    field("until").value = "";
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    run(values());
  };
  form.onreset = () => {
    saved.selectedIndex = 0;
    run(new URLSearchParams());
  };
  const searches = JSON.parse(win.localStorage.getItem("searches") ?? "[]");
  function refresh() {
    saved.length = 1;
    for (const [name] of searches) saved.add(new win.Option(name, name));
    win.localStorage.setItem("searches", JSON.stringify(searches));
  }
  refresh();
  doc.getElementById("save").onclick = () => {
    const name = win.prompt("Search name");
    if (name) {
      searches.push([name, String(values())]);
      refresh();
      saved.selectedIndex = searches.length;
    }
  };
  saved.onchange = () => {
    if (saved.selectedIndex) apply(new URLSearchParams(searches[saved.selectedIndex - 1][1]));
  };
  doc.getElementById("remove").onclick = () => {
    if (saved.selectedIndex) {
      searches.splice(saved.selectedIndex - 1, 1);
      refresh();
    }
  };
  return {
    select(key, value) {
      field(key).value = value;
      doc.getElementById("more").open = true;
      run(values());
    },
    range(from, until) {
      const params = values();
      params.delete("minutes");
      params.set("from", from);
      params.set("until", until);
      doc.getElementById("more").open = true;
      apply(params);
    },
  };
}
