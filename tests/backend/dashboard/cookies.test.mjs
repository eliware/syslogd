import { expect, jest, test } from "@jest/globals";
import createCookies from "../../../src/backend/dashboard/cookies.mjs";

test("reads the named cookie from a cookie header", () => {
  const cookies = createCookies("https://app.example.com");
  expect(cookies.read({ headers: { cookie: "other=value; syslogd_session=token" } })).toBe("token");
  expect(cookies.read({ headers: {} })).toBeUndefined();
});

test("writes secure cookies for HTTPS callbacks", () => {
  const cookies = createCookies("https://app.example.com");
  const reply = { header: jest.fn() };
  cookies.set(reply, "token", 60);
  expect(reply.header).toHaveBeenCalledWith(
    "Set-Cookie",
    "syslogd_session=token; Path=/; HttpOnly; SameSite=Lax; Max-Age=60; Secure",
  );
});

test("allows local HTTP cookies for loopback callbacks", () => {
  const cookies = createCookies("http://localhost");
  const reply = { header: jest.fn() };
  cookies.set(reply, "", 0);
  expect(reply.header.mock.calls[0][1]).toBe(
    "syslogd_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0",
  );
});
