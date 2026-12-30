import { constants, createSnowflakeGenerator } from "@eliware/common/snowflake";
import getRelay from "../dashboard/relay.mjs";
import ingest from "./ingest.mjs";
import createSyslogListeners from "./listeners.mjs";
import getTableName from "./table-name.mjs";

export default function createSyslogCollector({
  database,
  port,
  log,
  createListeners = createSyslogListeners,
  schedule = setInterval,
  cancel = clearInterval,
  now = () => new Date(),
}) {
  const { epoch, sequenceBits, workerBits, processBits } = constants;
  const shift = sequenceBits + workerBits + processBits;
  const sequenceMask = (1n << sequenceBits) - 1n;
  let clock = epoch;
  const generate = createSnowflakeGenerator({ now: () => clock });

  function allocate(received) {
    if (BigInt(received) > clock) clock = BigInt(received);
    const id = generate();
    // Use a new millisecond after the last sequence value.
    if ((BigInt(id) & sequenceMask) === sequenceMask) clock++;
    return id;
  }

  const relay = getRelay(database);
  const queue = [];
  let pending;
  let timer;

  const listeners = createListeners({
    port,
    log,
    onMessage(message) {
      if (Buffer.byteLength(message.line, "utf8") > 65535) {
        log.error("Syslog message exceeds the database limit");
        return;
      }
      if (queue.length >= 10000) {
        log.error("Syslog buffer is full");
        return;
      }
      const date = now();
      const record = {
        ...message,
        ...ingest(message.line),
        table: getTableName(date),
        received: date.getTime(),
        id: allocate(date.getTime()),
      };
      queue.push(record);
      relay.publish(record);
    },
  });

  function flush() {
    if (pending) return pending;
    if (!queue.length) return Promise.resolve(true);
    const table = queue[0].table;
    const firstOther = queue.findIndex((row) => row.table !== table);
    const size = Math.min(500, firstOther < 0 ? queue.length : firstOther);
    const rows = queue.slice(0, size);
    pending = Promise.resolve()
      .then(() => database.write(table, rows))
      .then((written) => {
        queue.splice(0, written).forEach(relay.remove);
        return true;
      })
      .catch((error) => {
        if (error.code === "ROW_REJECTED") {
          relay.remove(queue.shift());
          log.error("Syslog row exceeds database limits");
          return true;
        }
        log.error("Syslog batch failed");
        return false;
      })
      .finally(() => {
        pending = undefined;
      });
    return pending;
  }

  async function start() {
    const latest = await database.logs?.latest();
    if (latest) clock = epoch + (BigInt(latest.id) >> shift) + 1n;
    await listeners.start();
    timer = schedule(() => void flush(), 50);
  }

  async function stop() {
    cancel(timer);
    await listeners.stop();
    while (pending || queue.length) {
      if (!(await flush())) throw new Error("Unable to flush syslog messages");
    }
  }

  return { start, stop, isReady: () => listeners.isReady() && queue.length < 10000 };
}
