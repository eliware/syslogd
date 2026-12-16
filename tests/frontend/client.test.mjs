jest.unstable_mockModule("../../src/frontend/dashboard.mjs", () => ({ default: jest.fn() }));
import { expect, jest, test } from "@jest/globals";
const { default: renderHome } = await import("../../src/frontend/client.mjs");

test("renders Material Design icons and initializes the dashboard", () => {
  const element = { dataset: { icon: "server" }, append: jest.fn() };
  const createElementNS = jest.fn(() => ({ setAttribute: jest.fn(), append: jest.fn() }));
  const document = {
    querySelectorAll: () => [element],
    createElementNS,
    querySelector: () => null,
  };
  renderHome(document);
  renderHome({ ...document, defaultView: {}, querySelectorAll: () => [] });
  expect(createElementNS).toHaveBeenCalledTimes(2);
  expect(element.append).toHaveBeenCalledTimes(1);
});
