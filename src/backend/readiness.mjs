export default function createReadiness({ database, collector }) {
  return {
    ready: false,
    async check() {
      if (!this.ready || !collector.isReady()) return false;
      try {
        await database.check();
        return this.ready && collector.isReady();
      } catch {
        return false;
      }
    },
  };
}
