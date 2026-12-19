export default function bindSavedSearches(doc, win, saved, values, apply) {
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
}
