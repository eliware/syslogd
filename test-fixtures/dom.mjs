import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
export default function dom() {
  const win = new JSDOM(readFileSync("public/index.html", "utf8"), { url: "https://example.com" })
    .window;
  const doc = win.document;
  const row = {
    cursor: "1",
    received_at: "2026-01-01T00:00:00Z",
    raw_line: "hello",
    message: "hello",
    remote_address: "localhost",
    severity: 6,
    hostname: null,
  };
  return {
    doc,
    win,
    row,
    get: (id) => doc.getElementById(id),
    levels: Array(9).fill(["Info", "blue"]),
  };
}
