import createLogReader from "../dashboard/log-reader.mjs";
import mysql from "mysql2/promise";
import getTableName from "./table-name.mjs";

const tableDefinition = `(
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  received_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  transport ENUM('tcp', 'udp') NOT NULL,
  remote_address VARCHAR(45) NOT NULL,
  remote_port INT UNSIGNED NULL,
  raw_line TEXT NOT NULL,
  PRIMARY KEY (id),
  KEY ix_received_at (received_at),
  KEY ix_transport_received_at (transport, received_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

export default function createSyslogDatabase(config, createPool = mysql.createPool) {
  const pool = createPool({ ...config, connectionLimit: 4, charset: "utf8mb4" });
  const tables = new Set();

  async function ensureTable(table) {
    if (!/^syslog_\d{8}$/.test(table)) throw new Error("Invalid syslog table name");
    if (tables.has(table)) return;
    await pool.execute(`CREATE TABLE IF NOT EXISTS \`${table}\` ${tableDefinition}`);
    tables.add(table);
  }

  async function check() {
    await pool.query("SELECT 1");
    await ensureTable(getTableName());
  }

  async function write(table, rows) {
    await ensureTable(table);
    const values = rows.flatMap((row) => [row.transport, row.address, row.port, row.line]);
    const placeholders = rows.map(() => "(?, ?, ?, ?)").join(", ");
    await pool.execute(
      `INSERT INTO \`${table}\` (transport, remote_address, remote_port, raw_line) VALUES ${placeholders}`,
      values,
    );
  }

  return { check, write, logs: createLogReader(pool), close: () => pool.end() };
}
