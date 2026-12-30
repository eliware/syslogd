export default function createQueue(database, relay, log) {
  const queue = [];
  let pending;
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

  return {
    flush,
    full: () => queue.length >= 10000,
    push: (record) => queue.push(record),
    async finish() {
      while (pending || queue.length) {
        if (!(await flush())) throw new Error("Unable to flush syslog messages");
      }
    },
  };
}
