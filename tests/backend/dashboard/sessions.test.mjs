import { expect, test } from "@jest/globals";
import createSessionStore from "../../../src/backend/dashboard/sessions.mjs";

test("expires and consumes sessions", () => {
  let time = 0;
  const store = createSessionStore({ now: () => time, lifetime: 10 });
  const first = store.create({ subject: "user" });
  expect(store.get(first)).toEqual({ subject: "user" });
  expect(store.consume(first)).toEqual({ subject: "user" });
  expect(store.get(first)).toBeNull();
  const second = store.create("pending", 5);
  time = 5;
  expect(store.get(second)).toBeNull();
  store.create("next");
  time = 20;
  store.create("after expiry");
});

test("limits the number of active sessions", () => {
  let time = 0;
  const store = createSessionStore({ now: () => time, lifetime: 1 });
  for (let index = 0; index < 10000; index++) store.create(index);
  expect(() => store.create("extra")).toThrow("Session capacity reached");
  time = 1;
  expect(store.get(store.create("new"))).toBe("new");
  time = 1;
  expect(store.get(store.create("new"))).toBe("new");
});

test("evicts the oldest pending transaction at capacity", () => {
  const store = createSessionStore({ evictOldest: true });
  const first = store.create("first");
  for (let index = 0; index < 10000; index++) store.create(index);
  expect(store.get(first)).toBeNull();
  expect(store.get(store.create("latest"))).toBe("latest");
});
