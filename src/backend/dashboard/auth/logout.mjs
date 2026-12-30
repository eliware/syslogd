export default function createLogout({ origin, store, transactions, cookies, client }) {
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

  return logout;
}
