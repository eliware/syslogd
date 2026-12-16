import startDashboard from "./dashboard.mjs";

import { mdiArrowDown, mdiLogout, mdiServer } from "@mdi/js";

const icons = { server: mdiServer, logout: mdiLogout, down: mdiArrowDown };

export default function renderHome(document) {
  for (const element of document.querySelectorAll("[data-icon]")) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", icons[element.dataset.icon]);
    svg.append(path);
    element.append(svg);
  }
  if (document.defaultView) return startDashboard(document, document.defaultView);
}
