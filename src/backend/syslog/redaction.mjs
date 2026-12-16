import { createPolicy, defaultPolicy, redactText, redactValue } from "@eliware/common/redact";

const policy = createPolicy({
  keys: [
    ...defaultPolicy.keys,
    "api_key",
    "access_token",
    "refresh_token",
    "refreshToken",
    "id_token",
    "client_secret",
    "private_key",
    "access_key",
    "session_id",
    "set_cookie",
    "x-api-key",
    "secret_access_key",
    "aws_secret_access_key",
  ],
});
export default function redactMessage(input) {
  const start = input.search(/\{|(?<!\S)\[(?=\s*["{\d[])/);
  if (start < 0) return redactText(input);
  try {
    const safe = redactValue(JSON.parse(input.slice(start)), policy);
    return (
      redactText(input.slice(0, start)) +
      JSON.stringify(safe, (_, value) => (typeof value === "string" ? redactText(value) : value))
    );
  } catch {
    return redactText(
      input.replace(
        /("(?:[\w-]*(?:password|token|secret|authorization|cookie|key|credential|signature|passphrase|passwd))"\s*:)[\s\S]*/gi,
        '$1"[REDACTED]"',
      ),
    );
  }
}
