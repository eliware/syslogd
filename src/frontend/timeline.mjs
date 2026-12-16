export default function timeline(doc, apply) {
  const chart = doc.getElementById("chart");
  const range = doc.getElementById("range");
  return (rows, levels) => {
    chart.replaceChildren();
    range.replaceChildren();
    if (!rows.length) return;
    const start = Date.parse(rows[0].received_at);
    const end = Date.parse(rows.at(-1).received_at);
    const width = Math.max(1, Math.ceil((end - start + 1) / 48));
    const bins = Array.from({ length: 48 }, () => Array(9).fill(0));
    for (const row of rows)
      bins[Math.min(47, Math.max(0, Math.floor((Date.parse(row.received_at) - start) / width)))][
        row.severity + 1
      ]++;
    const totals = bins.map((bin) => bin.reduce((a, b) => a + b));
    const max = Math.max(...totals);
    let anchor;
    const stamp = (t) => new Date(t).toLocaleString();
    for (const [index, bin] of bins.entries()) {
      const bar = doc.createElement("button");
      bar.title = stamp(start + width * index) + " · " + totals[index] + " messages";
      bar.setAttribute("aria-label", bar.title);
      bin.forEach((count, i) => {
        if (!count) return;
        const part = doc.createElement("i");
        part.style.background = levels[i][1];
        part.style.height = (count / max) * 100 + "%";
        bar.title += " · " + levels[i][0] + " " + count;
        bar.append(part);
      });
      bar.onpointerdown = () => {
        anchor = index;
      };
      bar.onpointerenter = (event) => {
        if (event.buttons) bar.className = "selected";
      };
      bar.onclick = () =>
        apply(
          start + Math.min(anchor ?? index, index) * width,
          start + (Math.max(anchor ?? index, index) + 1) * width,
        );
      bar.onpointerup = () => {
        if (anchor !== undefined && anchor !== index) bar.click();
      };
      chart.append(bar);
    }
    for (const t of [start, end]) {
      const label = doc.createElement("span");
      label.textContent = stamp(t);
      range.append(label);
    }
  };
}
