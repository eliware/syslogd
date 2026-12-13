import { expect, test } from "@jest/globals";
import requestSchema from "../../../src/backend/api-example/request-schema.mjs";

test("defines the example request constraints", () => {
  expect(requestSchema.params.required).toContain("exampleId");
  expect(requestSchema.querystring.properties.source.type).toBe("string");
  expect(requestSchema.body.required).toContain("name");
});
