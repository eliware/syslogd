import { expect, jest, test } from "@jest/globals";
import writePwaAuditReport from "../../../src/backend/pwa-audit/report.mjs";

test("writes audit results and sets a failing exit code", () => {
  const write = jest.fn();
  const processObject = { stdout: { write }, exitCode: 0 };

  writePwaAuditReport(
    [
      { name: "Manifest loads", passed: true, detail: "" },
      { name: "App works offline", passed: false, detail: "worker did not respond" },
    ],
    processObject,
  );

  expect(write).toHaveBeenNthCalledWith(1, "PASS Manifest loads\n");
  expect(write).toHaveBeenNthCalledWith(2, "FAIL App works offline: worker did not respond\n");
  expect(processObject.exitCode).toBe(1);
});

test("uses the process output when every check passes", () => {
  writePwaAuditReport([{ name: "Manifest loads", passed: true, detail: "" }]);
});
