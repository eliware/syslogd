import { readFileSync } from "node:fs";

export default function loadCollectorConfig(environment, readCaFile = readFileSync) {
  const port = Number(environment.SYSLOG_PORT ?? 514);
  const databasePort = Number(environment.MYSQL_PORT ?? 3306);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new RangeError("SYSLOG_PORT must be an integer from 1 through 65535");
  }
  if (!Number.isInteger(databasePort) || databasePort < 1 || databasePort > 65535) {
    throw new RangeError("MYSQL_PORT must be an integer from 1 through 65535");
  }
  if (environment.MYSQL_SSL !== undefined && !["true", "false"].includes(environment.MYSQL_SSL)) {
    throw new RangeError("MYSQL_SSL must be true or false");
  }
  if (environment.MYSQL_TLS_CA_FILE && environment.MYSQL_SSL !== "true") {
    throw new RangeError("MYSQL_TLS_CA_FILE requires MYSQL_SSL=true");
  }
  let ca;
  if (environment.MYSQL_TLS_CA_FILE) {
    try {
      ca = readCaFile(environment.MYSQL_TLS_CA_FILE);
    } catch {
      throw new Error("Could not read MYSQL_TLS_CA_FILE");
    }
  }
  return {
    port,
    database: {
      host: environment.MYSQL_HOST ?? "localhost",
      port: databasePort,
      user: environment.MYSQL_USER ?? "syslog",
      password: environment.MYSQL_PASSWORD ?? "",
      database: environment.MYSQL_DATABASE ?? "syslog",
      ...(environment.MYSQL_SSL === "true"
        ? { ssl: { rejectUnauthorized: true, verifyIdentity: true, ...(ca ? { ca } : {}) } }
        : {}),
    },
  };
}
