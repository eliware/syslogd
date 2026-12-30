import createCursorCodec from "./cursor.mjs";

const relays = new WeakMap();
const { encode } = createCursorCodec();

export default function getRelay(database) {
  if (relays.has(database)) return relays.get(database);
  const pending = new Map();
  const listeners = new Set();

  function publish(record) {
    const [severity, facility, event_time, hostname, application, pid, msgid, structured, message] =
      record.parsed;
    const row = {
      id: record.id,
      cursor: encode(record.table, record.id),
      received_at: new Date(record.received).toISOString(),
      transport: record.transport,
      remote_address: record.address,
      remote_port: record.port,
      raw_line: record.line,
      severity,
      facility,
      event_time,
      hostname,
      application,
      pid,
      msgid,
      structured,
      message,
    };
    pending.set(record.id, row);
    for (const send of listeners) send(row);
  }

  function subscribe(send) {
    listeners.add(send);
    return { snapshot: Array.from(pending.values()), cancel: () => listeners.delete(send) };
  }

  const relay = { publish, subscribe, remove: (row) => pending.delete(row.id) };
  relays.set(database, relay);
  return relay;
}
