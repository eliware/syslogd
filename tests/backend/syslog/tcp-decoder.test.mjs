import { expect, jest, test } from "@jest/globals";
import createTcpDecoder from "../../../src/backend/syslog/tcp-decoder.mjs";

test("decodes split UTF-8 lines and the final unterminated line", () => {
  const onLine = jest.fn();
  const decoder = createTcpDecoder(onLine);
  const bytes = Buffer.from("a\r\né\nlast");
  decoder.write(bytes.subarray(0, 4));
  decoder.write(bytes.subarray(4));
  decoder.end();
  expect(onLine.mock.calls).toEqual([["a"], ["é"], ["last"]]);
});

test("does not emit an empty final line", () => {
  const onLine = jest.fn();
  const decoder = createTcpDecoder(onLine);
  decoder.write(Buffer.from("line\n"));
  decoder.end();
  expect(onLine.mock.calls).toEqual([["line"]]);
});
