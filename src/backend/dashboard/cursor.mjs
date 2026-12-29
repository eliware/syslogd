import createValidation from "./cursor/validation.mjs";

export default function createCursorCodec() {
  function encode(table, id) {
    return Buffer.from(JSON.stringify([table, String(id)])).toString("base64url");
  }

  return { encode, ...createValidation() };
}
