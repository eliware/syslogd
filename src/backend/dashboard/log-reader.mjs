import buildFilter from "./filter.mjs";
import createCursorCodec from "./cursor.mjs";
import getTableName from "../syslog/table-name.mjs";

export default function createLogReader(pool) {
  const { encode, validTable } = createCursorCodec();
  async function listTables() {
    const [rows] = await pool.query(
      "SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME REGEXP '^syslog_v2_[0-9]{8}$' ORDER BY TABLE_NAME",
    );
    return rows.map((row) => row.name).filter(validTable);
  }

  async function readTable(table, id, forward, limit, query) {
    const { sql, values } = buildFilter(query);
    const comparison = forward ? ">" : "<";
    const order = forward ? "ASC" : "DESC";
    const [rows] = await pool.execute(
      `SELECT CAST(id AS CHAR) AS id, received_at, transport, remote_address, remote_port, raw_line, severity, facility, event_time, hostname, application, pid, msgid, structured, message FROM \`${table}\` WHERE id ${comparison} CAST(? AS UNSIGNED) ${sql} ORDER BY \`${table}\`.id ${order} LIMIT ${limit}`,
      [id, ...values],
    );
    return rows.map((row) => ({ ...row, cursor: encode(table, row.id) }));
  }

  async function read(cursor, forward, query, limit = 100) {
    const tables = await listTables();
    if (!forward) tables.reverse();
    const rows = [];
    for (const table of tables) {
      if (cursor && (forward ? table < cursor.table : table > cursor.table)) continue;
      const id = cursor?.table === table ? cursor.id : forward ? "0" : "18446744073709551615";
      rows.push(...(await readTable(table, id, forward, limit - rows.length, query)));
      if (rows.length === limit) break;
    }
    return rows;
  }

  async function history(cursor, query) {
    const day = getTableName();
    const watermark = buildFilter(query).sql ? await latest() : null;
    const rows = (await read(cursor, false, query, 101)).reverse();
    const page = rows.slice(-100);
    return {
      rows: page,
      live: page.at(-1)?.cursor ?? encode(watermark?.table ?? day, watermark?.id ?? "0"),
      previous: rows.length > 100 ? page[0].cursor : null,
    };
  }

  async function latest(cursor) {
    const tables = (await listTables()).filter((table) => !cursor || table >= cursor.table);
    if (!tables.length) return null;
    const candidates = tables
      .map((table) => `SELECT '${table}' AS table_name, MAX(id) AS id FROM \`${table}\``)
      .join(" UNION ALL ");
    const [rows] = await pool.query(
      `SELECT table_name, CAST(id AS CHAR) AS id FROM (${candidates}) AS daily_latest WHERE id IS NOT NULL ORDER BY table_name DESC LIMIT 1`,
    );
    return rows[0] ? { table: rows[0].table_name, id: rows[0].id } : null;
  }

  return { history, latest, after: (cursor, query) => read(cursor, true, query) };
}
