import { randomBytes } from "node:crypto";

export default function createSessionStore({
  now = Date.now,
  lifetime = 3600000,
  evictOldest = false,
} = {}) {
  const sessions = new Map();

  function create(value, duration = lifetime) {
    if (sessions.size >= 10000 && evictOldest) {
      sessions.delete(sessions.keys().next().value);
    } else if (sessions.size >= 10000) {
      for (const [key, entry] of sessions) {
        if (entry.expires <= now()) sessions.delete(key);
      }
    }
    if (sessions.size >= 10000) throw new Error("Session capacity reached");
    const key = randomBytes(32).toString("base64url");
    sessions.set(key, { value, expires: now() + duration });
    return key;
  }

  function get(key) {
    const entry = sessions.get(key);
    if (!entry) return null;
    if (entry.expires <= now()) {
      sessions.delete(key);
      return null;
    }
    return entry.value;
  }

  function consume(key) {
    const value = get(key);
    sessions.delete(key);
    return value;
  }

  return { create, get, consume };
}
