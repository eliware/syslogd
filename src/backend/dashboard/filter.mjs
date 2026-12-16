export default function buildFilter(query = {}) {
  let sql = "";
  const values = [];
  for (const key of [
    "hostname",
    "application",
    "remote_address",
    "facility",
    "transport",
    "severity",
  ]) {
    if (!query[key]) continue;
    const list = String(query[key]).split(",").slice(0, 24);
    sql += " AND " + key + " IN (" + list.map(() => "?").join(",") + ")";
    values.push(...list);
  }
  for (const [key, condition] of Object.entries({
    q: "LOCATE(?,raw_line)>0",
    exclude: "LOCATE(?,raw_line)=0",
    from: "received_at>=FROM_UNIXTIME(?/1000)",
    until: "received_at<FROM_UNIXTIME(?/1000)",
    minutes: "received_at>=NOW(3)-INTERVAL ? MINUTE",
  })) {
    if (query[key]) {
      sql += " AND " + condition;
      values.push(String(query[key]));
    }
  }
  return { sql, values };
}
