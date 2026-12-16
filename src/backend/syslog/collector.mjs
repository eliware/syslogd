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
      queue.push({ ...message, ...ingest(message.line), table: getTableName(now()) });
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
        queue.splice(0, written);
        return true;
      })
      .catch((error) => {
        if (error.code === "ROW_REJECTED") {
          queue.shift();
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
