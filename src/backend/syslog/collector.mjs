import createAllocator from "./collector/ids.mjs";
import createQueue from "./collector/queue.mjs";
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
  const relay = getRelay(database);
  const { allocate, seed } = createAllocator();
  const queue = createQueue(database, relay, log);
  let timer;

  const listeners = createListeners({
    port,
    log,
    onMessage(message) {
      if (Buffer.byteLength(message.line, "utf8") > 65535) {
        log.error("Syslog message exceeds the database limit");
        return;
      }
      if (queue.full()) {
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

  async function start() {
    seed(await database.logs?.latest());
    await listeners.start();
    timer = schedule(() => void queue.flush(), 50);
  }

  async function stop() {
    cancel(timer);
    await listeners.stop();
    await queue.finish();
  }

  return { start, stop, isReady: () => listeners.isReady() && !queue.full() };
}
