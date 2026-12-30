function fold(value) {
  return String(value).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export default function matches(query) {
  const tests = [];
  for (const key of [
    "hostname",
    "application",
    "remote_address",
    "facility",
    "transport",
    "severity",
  ]) {
    if (!query[key]) continue;
    const choices = new Set(String(query[key]).split(",").slice(0, 24).map(fold));
    tests.push((row) => row[key] != null && choices.has(fold(row[key])));
  }
  if (query.q) tests.push((row) => fold(row.raw_line).includes(fold(query.q)));
  if (query.exclude) tests.push((row) => !fold(row.raw_line).includes(fold(query.exclude)));
  if (query.from) tests.push((row) => Date.parse(row.received_at) >= Number(query.from));
  if (query.until) tests.push((row) => Date.parse(row.received_at) < Number(query.until));
  if (query.minutes)
    tests.push((row) => Date.parse(row.received_at) >= Date.now() - Number(query.minutes) * 60000);
  return (row) => tests.every((test) => test(row));
}
