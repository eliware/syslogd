export default function parseStructuredMessage(message) {
  if (!message.startsWith("{")) return {};
  let data;
  try {
    data = JSON.parse(message);
  } catch {
    return {};
  }
  const priority = data.level ?? data.severity;
  const severity = [
    "emergency",
    "alert",
    "critical",
    "error",
    "warning",
    "notice",
    "info",
    "debug",
  ].indexOf(
    (typeof priority === "string" ? priority : "").toLowerCase().replace(/^warn$/, "warning"),
  );
  return {
    severity,
    timestamp: data.timestamp,
    hostname: data.hostname,
    application: data.app,
  };
}
