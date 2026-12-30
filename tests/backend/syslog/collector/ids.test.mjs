import { expect, test } from "@jest/globals";
import subject from "../../../../src/backend/syslog/collector/ids.mjs";

test("allocates increasing IDs across clock rollback and a new collector", () => {
  const first = subject();
  const id = first.allocate(1800000000000);
  const later = first.allocate(1799999999999);
  expect(BigInt(later)).toBeGreaterThan(BigInt(id));
  const second = subject();
  second.seed({ id: later });
  expect(BigInt(second.allocate(1799999999999))).toBeGreaterThan(BigInt(later));
});
