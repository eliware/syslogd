import { expect, jest, test } from "@jest/globals";
import handleApiExample from "../../../src/backend/api-example/handler.mjs";

test("sends the mapped response for an API request", () => {
  const request = {
    params: { exampleId: "example-123" },
    body: { name: "Example item" },
    query: {},
  };
  const reply = { send: jest.fn() };

  handleApiExample(request, reply);

  expect(reply.send).toHaveBeenCalledWith({ id: "example-123", name: "Example item" });
});
