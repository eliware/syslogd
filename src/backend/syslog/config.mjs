export default function loadCollectorConfig(environment) {
  const port = Number(environment.SYSLOG_PORT ?? 514);
  const databasePort = Number(environment.MYSQL_PORT ?? 3306);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new RangeError("SYSLOG_PORT must be an integer from 1 through 65535");
  }
  if (!Number.isInteger(databasePort) || databasePort < 1 || databasePort > 65535) {
    throw new RangeError("MYSQL_PORT must be an integer from 1 through 65535");
  }
  return {
    port,
    database: {
      host: environment.MYSQL_HOSTNAME ?? "localhost",
      port: databasePort,
      user: environment.MYSQL_USERNAME ?? "syslog",
      password: environment.MYSQL_PASSWORD ?? "",
      database: environment.MYSQL_DATABASE ?? "syslog",
      ...(environment.MYSQL_TLS === "true"
        ? { ssl: { rejectUnauthorized: true, verifyIdentity: true } }
        : {}),
    },
  };
}
