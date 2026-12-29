import { expect, jest, test } from "@jest/globals";
import bindSavedSearches from "../../../src/frontend/filters/saved-searches.mjs";
import dom from "../../../test-fixtures/dom.mjs";

test("persists, restores, and removes saved searches", () => {
  const { doc, win, get } = dom();
  const apply = jest.fn();
  const values = () => new URLSearchParams("hostname=demo");
  bindSavedSearches(doc, win, get("saved"), values, apply);
  win.prompt = () => "Demo";
  get("save").click();
  expect(JSON.parse(win.localStorage.getItem("searches"))).toEqual([["Demo", "hostname=demo"]]);
  get("saved").selectedIndex = 1;
  get("saved").onchange();
  expect(apply.mock.calls[0][0].get("hostname")).toBe("demo");
  get("remove").click();
  expect(JSON.parse(win.localStorage.getItem("searches"))).toEqual([]);
  win.prompt = () => "";
  get("save").click();
  get("saved").selectedIndex = 0;
  get("saved").onchange();
  get("remove").click();
});

test.each(["{", "{}", '[null, 2, ["bad"], ["ok", 2]]'])(
  "ignores malformed saved searches from local storage",
  (stored) => {
    const { doc, win, get } = dom();
    win.localStorage.setItem("searches", stored);
    bindSavedSearches(doc, win, get("saved"), () => "", jest.fn());
    expect(get("saved").length).toBe(1);
    expect(win.localStorage.getItem("searches")).toBe("[]");
  },
);
