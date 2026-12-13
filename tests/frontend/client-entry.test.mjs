import { expect, jest, test } from "@jest/globals";

const documentMock = {};
const serviceWorkerMock = { register: jest.fn().mockResolvedValue(undefined) };
const renderHome = jest.fn();
globalThis.document = documentMock;
globalThis.navigator = { serviceWorker: serviceWorkerMock };
jest.unstable_mockModule("../../src/frontend/client.mjs", () => ({ default: renderHome }));
const startClient = (await import("../../src/frontend/client-entry.mjs")).default;
delete globalThis.document;
delete globalThis.navigator;

test("passes the page document to the browser client", () => {
  expect(renderHome).toHaveBeenCalledWith(documentMock);
});

test("registers the app service worker", () => {
  expect(serviceWorkerMock.register).toHaveBeenCalledWith("/service-worker.js");
});

test.each([{}, undefined])(
  "initializes the page without service worker support",
  (browserNavigator) => {
    const documentObject = {};

    expect(() => startClient(documentObject, browserNavigator)).not.toThrow();
    expect(renderHome).toHaveBeenLastCalledWith(documentObject);
  },
);

test("logs service worker registration failures", async () => {
  const error = new Error("registration failed");
  const registration = jest.fn().mockRejectedValue(error);
  const logError = jest.spyOn(console, "error").mockImplementation(() => {});

  await startClient({}, { serviceWorker: { register: registration } });

  expect(registration).toHaveBeenCalledWith("/service-worker.js");
  expect(logError).toHaveBeenCalledWith("Offline support setup failed.", error);
  logError.mockRestore();
});
