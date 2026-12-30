const names = [
  "unknown",
  "emergency",
  "alert",
  "critical",
  "error",
  "warning",
  "notice",
  "info",
  "debug",
];
export default function filterOptions(values) {
  let severity, minutes;
  if (values.severity !== undefined) {
    const codes = values.severity
      .toLowerCase()
      .split(",")
      .map((name) => {
        if (/^[0-7]$/.test(name)) return Number(name);
        const index = names.indexOf(name);
        if (index < 0) throw Error();
        return index - 1;
      });
    severity = codes.join(",");
  }
  if (values.since !== undefined) {
    const match = /^([1-9]\d{0,5})([mhd])$/.exec(values.since);
    if (!match) throw Error();
    minutes = Number(match[1]) * { m: 1, h: 60, d: 1440 }[match[2]];
  }
  if (values.transport && !["tcp", "udp"].includes(values.transport)) throw Error();
  if (values.facility && !/^(?:[0-9]|1[0-9]|2[0-3])$/.test(values.facility)) throw Error();
  return { severity, minutes };
}
