const cookieName = "syslogd_session";

export default function createCookies(origin) {
  const secure = origin?.startsWith("https:") ? "; Secure" : "";

  function read(request) {
    return (request.headers.cookie ?? "")
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(cookieName + "="))
      ?.slice(cookieName.length + 1);
  }

  function set(reply, key, age) {
    reply.header(
      "Set-Cookie",
      `${cookieName}=${key}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure}`,
    );
  }

  return { read, set };
}
