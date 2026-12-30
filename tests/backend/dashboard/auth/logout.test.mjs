import { expect, jest, test } from "@jest/globals";
import subject from "../../../../src/backend/dashboard/auth/logout.mjs";

test("rejects a different origin before touching cookies or sessions", async () => {
  const logout = subject({ origin: "https://app.example.com" });
  const reply = { code: jest.fn().mockReturnThis(), send: jest.fn() };
  await logout({ headers: { origin: "https://other.example.com" } }, reply);
  expect(reply.code).toHaveBeenCalledWith(403);
  expect(reply.send).toHaveBeenCalledWith("Access denied.");
});
