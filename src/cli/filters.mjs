export default function buildFilters(values, keys, severity, minutes) {
  const params = new URLSearchParams();
  for (const [key, field] of Object.entries(keys)) if (values[key]) params.set(field, values[key]);
  if (severity) params.set("severity", severity);
  if (minutes) params.set("minutes", minutes);
  return params;
}
