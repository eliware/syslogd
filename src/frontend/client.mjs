export default function renderHome(document) {
  const status = document.querySelector("[data-status]");
  if (!status) return;
  status.textContent = "Syslogd client assets loaded.";
}
