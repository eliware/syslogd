import { expect, jest, test } from "@jest/globals";
import create from "../../src/frontend/view.mjs";
import dom from "../../test-fixtures/dom.mjs";
test("virtualizes, highlights and groups matching records", () => {
  const { doc, win, row, get, levels } = dom();
  const select = jest.fn();
  const view = create(doc, win, levels, select);
  view.update(Array(100).fill(row), "hell");
  expect(doc.querySelectorAll(".record").length).toBeLessThan(100);
  doc.querySelector(".record button").click();
  doc.querySelector("dialog").showModal = jest.fn();
  doc.querySelector(".record button:last-child").click();
  get("fold").checked = true;
  get("compact").checked = true;
  win.innerWidth = 390;
  view.update(
    [
      row,
      row,
      { ...row, raw_line: "other", hostname: "example", application: "app", event_time: "today" },
    ],
    "missing",
  );
  doc.querySelector(".record:last-child button").click();
  expect(doc.querySelector(".record").textContent).toContain("×2");
});
