import { expect, jest, test } from "@jest/globals";
import renderHome from "../../src/frontend/client.mjs";

test("renders Material Design icons and initializes the dashboard", () => {
  const element = { dataset: { icon: "server" }, append: jest.fn() };
  const createElementNS = jest.fn(() => ({ setAttribute: jest.fn(), append: jest.fn() }));
  const document = {
    querySelectorAll: () => [element],
    createElementNS,
    querySelector: () => null,
  };
  renderHome(document);
  expect(createElementNS).toHaveBeenCalledTimes(2);
  expect(element.append).toHaveBeenCalledTimes(1);
});
