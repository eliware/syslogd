const responseSchema = {
  200: {
    type: "object",
    properties: {
      id: { type: "string" },
      name: { type: "string" },
      description: { type: "string", maxLength: 280 },
      source: { type: "string", minLength: 1, maxLength: 40 },
    },
    required: ["id", "name"],
    additionalProperties: false,
  },
};

export default responseSchema;
