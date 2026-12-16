import { StringDecoder } from "node:string_decoder";

export default function createTcpDecoder(onLine) {
  const decoder = new StringDecoder("utf8");
  let buffer = "";

  function consume(text) {
    buffer += text;
    const lines = buffer.split("\n");
    buffer = lines.pop();
    for (const line of lines) onLine(line.replace(/\r$/, ""));
  }

  return {
    write: (chunk) => consume(decoder.write(chunk)),
    end: () => {
      consume(decoder.end());
      if (buffer.length) onLine(buffer.replace(/\r$/, ""));
      buffer = "";
    },
  };
}
