export default function createValidation() {
  const tablePattern = /^syslog_v2_\d{8}$/;

  function validTable(table) {
    return typeof table === "string" && tablePattern.test(table);
  }

  function decode(cursor) {
    try {
      const [table, id] = JSON.parse(Buffer.from(cursor, "base64url").toString());
      if (!validTable(table) || typeof id !== "string" || !/^\d{1,20}$/.test(id)) return null;
      return { table, id };
    } catch {
      return null;
    }
  }

  return { decode, validTable };
}
