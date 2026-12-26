import redactMessage from "./redaction.mjs";
import parseMessage from "./ingest/parser.mjs";

export default function ingest(input) {
  const line = redactMessage(input);
  return { line, parsed: parseMessage(line) };
}
