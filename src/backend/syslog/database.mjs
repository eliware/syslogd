import createLogReader from "../dashboard/log-reader.mjs";
import mysql from "mysql2/promise";
import getTableName from "./table-name.mjs";
import planSyslogWrite from "./write-plan.mjs";

const tableDefinition = `(
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  received_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  transport ENUM('tcp', 'udp') NOT NULL,
  remote_address VARCHAR(45) NOT NULL,
  remote_port INT UNSIGNED NULL,
  raw_line MEDIUMTEXT NOT NULL,
  severity SMALLINT NOT NULL, facility SMALLINT NOT NULL,
  event_time TEXT, hostname TEXT, application TEXT, pid TEXT, msgid TEXT, structured MEDIUMTEXT, message MEDIUMTEXT,
  KEY ix_level (severity, facility), KEY ix_host (hostname(100)), KEY ix_app (application(100)), KEY ix_event (event_time(40)),
  PRIMARY KEY (id),
  KEY ix_received_at (received_at),
  KEY ix_transport_received_at (transport, received_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

export default function createSyslogDatabase(config, createPool = mysql.createPool) {
  const pool = createPool({ ...config, connectionLimit: 4, charset: "utf8mb4" });
  const tables = new Set();
  let packetLimit;

  async function getPacketLimit() {
    if (!packetLimit) {
      packetLimit = pool.query("SELECT @@max_allowed_packet AS packetLimit").then(
        ([rows]) => Math.min(Number(rows[0].packetLimit), 1024 * 1024),
        (error) => {
          packetLimit = undefined;
          throw error;
        },
      );
    }
    return packetLimit;
  }

  async function ensureTable(table) {
    if (!/^syslog_v2_\d{8}$/.test(table)) throw new Error("Invalid syslog table name");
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
    const limit = await getPacketLimit();
    let plan = planSyslogWrite(table, rows, limit);
    while (true) {
      if (!plan.count) {
        throw Object.assign(new Error("Syslog row exceeds the packet limit"), {
          code: "ROW_REJECTED",
        });
      }
      try {
        await pool.execute(plan.sql, plan.values);
        return plan.count;
      } catch (error) {
        // The server can commit a write before the connection fails.
        if (error.code === "ER_DUP_ENTRY") {
          const [stored] = await pool.execute(
            `SELECT raw_line FROM \`${table}\` WHERE id = CAST(? AS UNSIGNED)`,
            [rows[0].id],
          );
          if (stored[0]?.raw_line === rows[0].line) return 1;
        }
        if (
          ![
            "ER_NET_PACKET_TOO_LARGE",
            "ER_DATA_TOO_LONG",
            "ER_WARN_DATA_OUT_OF_RANGE",
            "ER_TRUNCATED_WRONG_VALUE_FOR_FIELD",
          ].includes(error.code)
        ) {
          throw error;
        }
        if (plan.count === 1) {
          throw Object.assign(new Error("Syslog row was rejected"), { code: "ROW_REJECTED" });
        }
        plan = planSyslogWrite(table, rows.slice(0, Math.floor(plan.count / 2)), limit);
      }
    }
  }

  return { check, write, logs: createLogReader(pool), close: () => pool.end() };
}
