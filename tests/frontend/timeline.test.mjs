import { expect, jest, test } from "@jest/globals";
import create from "../../src/frontend/timeline.mjs";
import dom from "../../test-fixtures/dom.mjs";
test("selects single and multiple bins", () => {
  const { doc, row, get, levels } = dom();
  const apply = jest.fn();
  const draw = create(doc, apply);
  draw([], levels);
  draw([row], levels);
  const [a, b] = get("chart").children;
  a.click();
  a.onpointerdown();
  a.onpointerup();
  b.onpointerenter({ buttons: 0 });
  b.onpointerenter({ buttons: 1 });
  b.onpointerup();
  expect(apply).toHaveBeenCalledTimes(2);
});
