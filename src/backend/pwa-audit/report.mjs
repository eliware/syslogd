export default function writePwaAuditReport(checks, processObject = process) {
  for (const check of checks) {
    processObject.stdout.write(
      `${check.passed ? "PASS" : "FAIL"} ${check.name}${check.detail ? `: ${check.detail}` : ""}\n`,
    );
  }

  if (checks.some((check) => !check.passed)) processObject.exitCode = 1;
}
