import handleApiExample from "./handler.mjs";
import requestSchema from "./request-schema.mjs";
import responseSchema from "./response-schema.mjs";

export default function registerApiExampleRoutes(server) {
  server.post(
    "/api/examples/:exampleId",
    { schema: { ...requestSchema, response: responseSchema } },
    handleApiExample,
  );
}
