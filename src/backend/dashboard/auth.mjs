import { createEliDClient } from "@eliware/elid-client";
import createSessionStore from "./sessions.mjs";
import createCookies from "./cookies.mjs";

export default function createDashboardAuth(environment, clientFactory = createEliDClient) {
  const configured =
    environment.ELID_ISSUER &&
    environment.ELID_CLIENT_ID &&
    environment.ELID_CLIENT_SECRET &&
    environment.ELID_REDIRECT_URI &&
    environment.ELID_ALLOWED_SUBJECT;
  const client = configured
    ? clientFactory({
        issuer: environment.ELID_ISSUER,
        clientId: environment.ELID_CLIENT_ID,
        clientSecret: environment.ELID_CLIENT_SECRET,
        redirectUri: environment.ELID_REDIRECT_URI,
        scopes: ["openid", "profile"],
      })
    : null;
  const origin = configured ? new URL(environment.ELID_REDIRECT_URI).origin : null;
  if (
    origin &&
    !origin.startsWith("https:") &&
    origin !== "http://localhost" &&
    origin !== "http://127.0.0.1" &&
    !origin.startsWith("http://localhost:") &&
    !origin.startsWith("http://127.0.0.1:")
  ) {
    throw new Error("Use HTTPS for remote elid callbacks.");
  }
  const cookies = createCookies(origin);
  const store = createSessionStore();
  const transactions = createSessionStore({ evictOldest: true });

  function session(request) {
    const value = store.get(cookies.read(request));
    return value?.subject ? value : null;
  }

  async function login(request, reply) {
    if (!client) return reply.code(503).send("Authentication is not configured.");
    try {
      const { authorizationUrl, transaction } = await client.createAuthorizationRequest();
      store.consume(cookies.read(request));
      transactions.consume(cookies.read(request));
      cookies.set(reply, transactions.create({ transaction }, 300000), 300);
      return reply.redirect(authorizationUrl);
    } catch {
      return reply.code(503).send("Authentication is unavailable.");
    }
  }

  async function callback(request, reply) {
    const pending = transactions.consume(cookies.read(request));
    cookies.set(reply, "", 0);
    if (!client || !pending?.transaction) return reply.code(401).send("Sign-in expired.");
    try {
      const { code, state, error } = request.query;
      const tokens = await client.exchangeAuthorizationCode({
        code,
        state,
        error,
        transaction: pending.transaction,
      });
      if (tokens.identity?.subject !== environment.ELID_ALLOWED_SUBJECT) {
        return reply.code(403).send("Access denied.");
      }
      const duration = Math.min(tokens.expiresIn ?? 3600, 3600);
      const key = store.create(
        { subject: tokens.identity.subject, refreshToken: tokens.refreshToken },
        duration * 1000,
      );
      cookies.set(reply, key, duration);
      return reply.redirect("/");
    } catch {
      return reply.code(401).send("Sign-in failed.");
    }
  }

  async function logout(request, reply) {
    if (!origin || request.headers.origin !== origin) return reply.code(403).send("Access denied.");
    const value = store.consume(cookies.read(request));
    transactions.consume(cookies.read(request));
    cookies.set(reply, "", 0);
    if (value?.refreshToken) {
      try {
        await client.revokeToken(value.refreshToken, "refresh_token");
      } catch {
        return reply.redirect("/auth/login");
      }
    }
    return reply.redirect("/auth/login");
  }

  return { session, login, callback, logout };
}
