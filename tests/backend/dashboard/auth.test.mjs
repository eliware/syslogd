import { expect, jest, test } from "@jest/globals";
import createDashboardAuth from "../../../src/backend/dashboard/auth.mjs";

const environment = {
  ELID_ISSUER: "https://auth.example.com",
  ELID_CLIENT_ID: "client",
  ELID_CLIENT_SECRET: "secret",
  ELID_REDIRECT_URI: "https://app.example.com/auth/callback",
  ELID_ALLOWED_SUBJECT: "user",
};

function reply() {
  return {
    headers: {},
    header(name, value) {
      this.headers[name] = value;
      return this;
    },
    code(status) {
      this.status = status;
      return this;
    },
    send(body) {
      this.body = body;
      return this;
    },
    redirect(location) {
      this.location = location;
      return this;
    },
  };
}

function setup(env = environment) {
  const client = {
    createAuthorizationRequest: jest.fn().mockResolvedValue({
      authorizationUrl: "https://auth.example.com/login",
      transaction: { state: "state" },
    }),
    exchangeAuthorizationCode: jest
      .fn()
      .mockResolvedValue({ identity: { subject: "user" }, refreshToken: "refresh", expiresIn: 60 }),
    revokeToken: jest.fn().mockResolvedValue(undefined),
  };
  const factory = jest.fn(() => client);
  return { auth: createDashboardAuth(env, factory), client, factory };
}

function request(cookie, query = {}) {
  return { headers: { cookie, origin: "https://app.example.com" }, query };
}

function cookie(response) {
  return response.headers["Set-Cookie"].split(";")[0];
}

test("signs in the allowed user and revokes the session on sign out", async () => {
  const { auth, client, factory } = setup();
  expect(factory.mock.calls[0][0].scopes).toEqual(["openid", "profile"]);
  const login = reply();
  await auth.login(request(), login);
  expect(login.location).toContain("auth.example.com");
  expect(login.headers["Set-Cookie"]).toContain("Secure");
  expect(auth.session(request(cookie(login)))).toBeNull();
  const callback = reply();
  await auth.callback(request(cookie(login), { code: "code", state: "state" }), callback);
  expect(callback.location).toBe("/");
  const session = cookie(callback);
  expect(auth.session(request(session)).subject).toBe("user");
  expect(client.exchangeAuthorizationCode).toHaveBeenCalledWith(
    expect.objectContaining({ code: "code", state: "state" }),
  );
  const repeated = reply();
  await auth.callback(request(cookie(login)), repeated);
  expect(repeated.status).toBe(401);
  const logout = reply();
  await auth.logout(request(session), logout);
  expect(client.revokeToken).toHaveBeenCalledWith("refresh", "refresh_token");
  expect(auth.session(request(session))).toBeNull();
});

test("rejects unauthorized identities and failed requests", async () => {
  const { auth, client } = setup();
  client.createAuthorizationRequest.mockRejectedValueOnce(new Error());
  const unavailable = reply();
  await auth.login(request(), unavailable);
  expect(unavailable.status).toBe(503);
  client.exchangeAuthorizationCode.mockResolvedValueOnce({ identity: { subject: "other" } });
  let login = reply();
  await auth.login(request(), login);
  let callback = reply();
  await auth.callback(request(cookie(login)), callback);
  expect(callback.status).toBe(403);
  client.exchangeAuthorizationCode.mockRejectedValueOnce(new Error());
  login = reply();
  await auth.login(request(), login);
  callback = reply();
  await auth.callback(request(cookie(login)), callback);
  expect(callback.status).toBe(401);
  const forbidden = reply();
  await auth.logout({ headers: {} }, forbidden);
  expect(forbidden.status).toBe(403);
});

test("handles missing settings and failed token revocation", async () => {
  const { auth: disabled } = setup({});
  const result = reply();
  await disabled.login(request(), result);
  expect(result.status).toBe(503);
  const callback = reply();
  await disabled.callback(request(), callback);
  expect(callback.status).toBe(401);
  const { auth, client } = setup({
    ...environment,
    ELID_REDIRECT_URI: "http://localhost/auth/callback",
  });
  const login = reply();
  await auth.login(request(), login);
  expect(login.headers["Set-Cookie"]).not.toContain("Secure");
  client.exchangeAuthorizationCode.mockResolvedValueOnce({
    identity: { subject: "user" },
    refreshToken: "refresh",
  });
  const signedIn = reply();
  await auth.callback(request(cookie(login)), signedIn);
  client.revokeToken.mockRejectedValueOnce(new Error());
  const logout = reply();
  await auth.logout({ headers: { cookie: cookie(signedIn), origin: "http://localhost" } }, logout);
  expect(logout.location).toBe("/auth/login");
  const empty = reply();
  await auth.logout({ headers: { origin: "http://localhost" } }, empty);
  expect(empty.location).toBe("/auth/login");
});

test("uses the default elid client factory", () => {
  expect(createDashboardAuth(environment).session(request())).toBeNull();
});

test("rejects remote HTTP callbacks", () => {
  expect(() =>
    setup({ ...environment, ELID_REDIRECT_URI: "http://app.example.com/auth/callback" }),
  ).toThrow("Use HTTPS");
});
