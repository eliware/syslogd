import createApiExampleResponse from "./response.mjs";

export default function handleApiExample(request, reply) {
  return reply.send(createApiExampleResponse(request));
}
