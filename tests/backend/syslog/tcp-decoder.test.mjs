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

test("decodes split octet frames and resumes newline framing", () => {
  const onLine = jest.fn();
  const decoder = createTcpDecoder(onLine);
  const bytes = Buffer.from("4 é\nx5 helloafter\n123");
  decoder.write(bytes.subarray(0, 3));
  decoder.write(bytes.subarray(3, 9));
  decoder.write(bytes.subarray(9));
  decoder.end();
  expect(onLine.mock.calls).toEqual([["é\nx"], ["hello"], ["after"], ["123"]]);
});

test("discards oversized and incomplete frames without retaining their content", () => {
  const onLine = jest.fn();
  const decoder = createTcpDecoder(onLine);
  decoder.write(Buffer.alloc(65536, 120));
  decoder.write(Buffer.from("\n65536 "));
  decoder.write(Buffer.alloc(65536, 120));
  decoder.write(Buffer.from("2 ok5 no"));
  decoder.end();
  expect(onLine.mock.calls).toEqual([["ok"]]);
});
