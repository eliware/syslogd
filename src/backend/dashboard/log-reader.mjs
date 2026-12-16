import createCursorCodec from "./cursor.mjs";
import getTableName from "../syslog/table-name.mjs";

export default function createLogReader(pool) {
  const { encode, validTable } = createCursorCodec();
  async function listTables() {
    const [rows] = await pool.query(
      "SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME REGEXP '^syslog_[0-9]{8}$' ORDER BY TABLE_NAME",
    );
    return rows.map((row) => row.name).filter(validTable);
  }

  async function readTable(table, id, forward, limit) {
    const comparison = forward ? ">" : "<";
    const order = forward ? "ASC" : "DESC";
    const [rows] = await pool.execute(
      `SELECT CAST(id AS CHAR) AS id, received_at, transport, remote_address, remote_port, raw_line FROM \`${table}\` WHERE id ${comparison} CAST(? AS UNSIGNED) ORDER BY \`${table}\`.id ${order} LIMIT ${limit}`,
      [id],
    );
    return rows.map((row) => ({ ...row, cursor: encode(table, row.id) }));
  }

  async function read(cursor, forward = false) {
    const tables = await listTables();
    if (!forward) tables.reverse();
    const rows = [];
    for (const table of tables) {
      if (cursor && (forward ? table < cursor.table : table > cursor.table)) continue;
      const id = cursor?.table === table ? cursor.id : forward ? "0" : "18446744073709551615";
      rows.push(...(await readTable(table, id, forward, 100 - rows.length)));
      if (rows.length === 100) break;
    }
    return rows;
  }

  async function history(cursor) {
    const rows = await read(cursor);
    return {
      rows: rows.reverse(),
      live: rows.at(-1)?.cursor ?? encode(getTableName(), "0"),
      previous: rows.length === 100 ? rows[0].cursor : null,
    };
  }

  return { history, after: (cursor) => read(cursor, true) };
}
