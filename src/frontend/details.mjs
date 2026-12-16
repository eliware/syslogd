export default function createDetails(doc, win) {
  const get = (id) => doc.getElementById(id);
  const dialog = doc.querySelector("dialog");
  const target = get("payload");
  function tree(parent, key, value) {
    if (value && typeof value === "object") {
      const branch = doc.createElement("details");
      branch.open = true;
      const title = doc.createElement("summary");
      title.textContent = key + " " + (Array.isArray(value) ? "[ ]" : "{ }");
      branch.append(title);
      for (const [name, child] of Object.entries(value)) tree(branch, name, child);
      parent.append(branch);
    } else {
      const line = doc.createElement("div");
      const token = doc.createElement(typeof value === "string" ? "span" : "em");
      token.textContent = JSON.stringify(value);
      line.append(key + ": ", token);
      parent.append(line);
    }
  }
  get("close").onclick = () => dialog.close();
  return (row) => {
    const meta = get("metadata");
    meta.replaceChildren();
    for (const [key, value] of Object.entries(row)) {
      if (value == null || ["message", "cursor", "raw_line"].includes(key)) continue;
      const button = doc.createElement("button");
      const label = doc.createElement("small");
      label.textContent = key.replaceAll("_", " ");
      button.append(label, String(value));
      button.title = "Copy field";
      button.onclick = () => win.navigator.clipboard.writeText(String(value));
      meta.append(button);
    }
    let original = false;
    function render() {
      target.replaceChildren();
      get("format").textContent = original ? "Formatted" : "Original layout";
      if (original) target.textContent = row.raw_line;
      else
        try {
          tree(target, "", JSON.parse(row.message));
        } catch {
          target.textContent = row.message;
        }
    }
    get("format").onclick = () => {
      original = !original;
      render();
    };
    get("copy").onclick = () =>
      win.navigator.clipboard.writeText(original ? row.raw_line : row.message);
    render();
    dialog.showModal();
  };
}
