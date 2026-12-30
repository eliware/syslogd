import { createInterface } from "node:readline";
import { Readable } from "node:stream";

export default async function followLogs({ params, cursor, get, print, wait }) {
  params.delete("before");
  let lastCursor = cursor;
  let retries = 0;
  while (true) {
    params.set("cursor", lastCursor);
    let eventCursor = lastCursor;
    let received = false;
    try {
      const response = await get("/api/logs/live");
      const lines = createInterface({
        input: Readable.fromWeb(response.body),
        crlfDelay: Infinity,
      });
      for await (const line of lines) {
        if (line.startsWith("id: ")) eventCursor = line.slice(4);
        if (line.startsWith("data: ")) {
          const row = JSON.parse(line.slice(6));
          print(row);
          lastCursor = eventCursor || row.cursor || lastCursor;
          received = true;
        }
      }
    } catch (error) {
      if (error instanceof SyntaxError) throw error;
      if (error.status && error.status < 500 && ![408, 425, 429].includes(error.status))
        throw error;
    }
    if (received) retries = 0;
    await wait([1000, 2000, 4000, 8000, 16000, 30000][Math.min(retries, 5)]);
    retries = Math.min(retries + 1, 5);
  }
}
