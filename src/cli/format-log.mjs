import levels from "../frontend/levels.mjs";

export default function formatLog(row, color = false) {
  const clean = (value) => String(value ?? "").replace(/[\p{Cc}\p{Cf}]/gu, " ");
  let timestamp = clean(row.received_at);
  if (color) {
    const severity =
      Number.isInteger(row.severity) && row.severity >= 0 && row.severity <= 7 ? row.severity : -1;
    const hex = levels[severity + 1][1].slice(1);
    const rgb = [0, 2, 4].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
    timestamp = "\x1b[38;2;" + rgb.join(";") + "m" + timestamp + "\x1b[0m";
  }
  return [timestamp, clean(row.remote_address), clean(row.raw_line)].join(" ");
}
