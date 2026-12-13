import { expect, test } from "@jest/globals";
import responseSchema from "../../../src/backend/api-example/response-schema.mjs";

test("defines the example response shape", () => {
  expect(responseSchema[200].required).toEqual(["id", "name"]);
  expect(responseSchema[200].additionalProperties).toBe(false);
  expect(responseSchema[200].properties.description.maxLength).toBe(280);
  expect(responseSchema[200].properties.source).toMatchObject({ minLength: 1, maxLength: 40 });
});
