import createCursorCodec from "./cursor.mjs";
import getRelay from "./relay.mjs";
import matches from "./matches.mjs";

function waitForDrain(response, isClosed) {
  return new Promise((resolve) => {
    function done() {
      response.off("drain", done);
      response.off("close", done);
      response.off("error", done);
      resolve();
    }
    response.once("drain", done);
    response.once("close", done);
    response.once("error", done);
    if (isClosed()) done();
  });
}

export default async function stream(database, request, reply, cursor, streams, canRead) {
  const { decode: decodeCursor } = createCursorCodec();
  reply.hijack();
  const response = reply.raw;
  response.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-store",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  let current = cursor;
  const accepts = matches(request.query);
  const queue = [];
  let closed = false;
  let busy = true;
  const { snapshot, cancel } = getRelay(database).subscribe(enqueue);
  const timer = setInterval(() => {
    if (!canRead(request)) return close();
    if (!busy && !response.write(": heartbeat\n\n")) void drain(true);
  }, 15000);

  function close() {
    if (closed) return;
    closed = true;
    cancel();
    clearInterval(timer);
    streams.delete(close);
    response.off("close", close);
    response.off("error", close);
    response.end();
  }

  function enqueue(row) {
    if (!accepts(row)) return;
    if (queue.length >= 256) return close();
    queue.push(row);
    if (!busy) void drain();
  }

  function write(row) {
    if (!canRead(request)) {
      close();
      return true;
    }
    const next = decodeCursor(row.cursor);
    if (
      next.table < current.table ||
      (next.table === current.table && BigInt(next.id) <= BigInt(current.id))
    )
      return true;
    current = next;
    return response.write(`id: ${row.cursor}\ndata: ${JSON.stringify(row)}\n\n`);
  }

  async function drain(blocked = false) {
    busy = true;
    try {
      if (blocked) await waitForDrain(response, () => closed);
      while (!closed && queue.length) {
        if (!write(queue.shift())) await waitForDrain(response, () => closed);
      }
      busy = false;
    } catch {
      close();
    }
  }

  streams.add(close);
  response.on("close", close);
  response.on("error", close);
  try {
    if (!response.write(": connected\n\n")) await waitForDrain(response, () => closed);
    while (!closed) {
      const rows = await database.logs.after(current, request.query);
      for (const row of rows) {
        if (closed) return;
        if (!write(row)) await waitForDrain(response, () => closed);
      }
      if (rows.length < 100) break;
    }
    for (const row of snapshot) {
      if (closed) return;
      if (accepts(row) && !write(row)) await waitForDrain(response, () => closed);
    }
    snapshot.length = 0;
    await drain();
  } catch {
    close();
  }
}
