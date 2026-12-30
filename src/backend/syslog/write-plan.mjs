const insertColumns =
  " (id, received_at, transport, remote_address, remote_port, raw_line, severity, facility, event_time, hostname, application, pid, msgid, structured, message) VALUES ";
const rowSql =
  "(?, FROM_UNIXTIME(CAST(? AS DECIMAL(16,0)) / 1000), " + Array(13).fill("?").join(", ") + ")";

export default function planSyslogWrite(table, rows, maxPacket) {
  const prefix = "INSERT INTO `" + table + "`" + insertColumns;
  const values = [];
  let sqlBytes = Buffer.byteLength(prefix) + 5;
  let valueBytes = 0;
  let count = 0;
  for (const row of rows.slice(0, 500)) {
    const fields = [
      row.id,
      row.received,
      row.transport,
      row.address,
      row.port,
      row.line,
      ...row.parsed,
    ];
    const fieldBytes = fields.reduce(
      (total, value) =>
        total +
        (value == null ? 0 : typeof value === "number" ? 8 : Buffer.byteLength(String(value)) + 9),
      0,
    );
    const nextSql = sqlBytes + rowSql.length + (count ? 2 : 0);
    const parameters = values.length + fields.length;
    const nextValues = valueBytes + fieldBytes;
    // Include packet headers, execute metadata, the null bitmap, and parameter types.
    const executeBytes = 4 + 10 + Math.ceil(parameters / 8) + 1 + parameters * 2 + nextValues;
    if (nextSql > maxPacket || executeBytes > maxPacket) break;
    sqlBytes = nextSql;
    valueBytes = nextValues;
    count++;
    values.push(...fields);
  }
  return { count, values, sql: prefix + Array(count).fill(rowSql).join(", ") };
}
