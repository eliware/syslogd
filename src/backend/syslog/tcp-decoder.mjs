const maxBytes = 65535;

export default function createTcpDecoder(onLine) {
  let mode = "prefix";
  let prefix = "";
  let parts = [];
  let size = 0;
  let remaining = 0;

  function reset() {
    mode = "prefix";
    prefix = "";
    parts = [];
    size = 0;
    remaining = 0;
  }

  function append(bytes) {
    size += bytes.length;
    if (size > maxBytes) {
      parts = [];
      return false;
    }
    if (bytes.length) parts.push(Buffer.from(bytes));
    return true;
  }

  function emit(trimCarriageReturn) {
    let line = Buffer.concat(parts).toString("utf8");
    if (trimCarriageReturn) line = line.replace(/\r$/, "");
    onLine(line);
    reset();
  }

  function write(chunk) {
    let offset = 0;
    while (offset < chunk.length) {
      if (mode === "prefix") {
        const byte = chunk[offset];
        if (byte >= 48 && byte <= 57 && prefix.length < 9) {
          prefix += String.fromCharCode(byte);
          offset++;
        } else if (byte === 32 && /^[1-9]\d*$/.test(prefix)) {
          remaining = Number(prefix);
          mode = remaining > maxBytes ? "discardOctets" : "octets";
          prefix = "";
          offset++;
        } else {
          mode = "line";
          append(Buffer.from(prefix));
          prefix = "";
        }
      } else if (mode === "line" || mode === "discardLine") {
        const newline = chunk.indexOf(10, offset);
        const end = newline < 0 ? chunk.length : newline;
        if (mode === "line" && !append(chunk.subarray(offset, end))) mode = "discardLine";
        offset = end + (newline < 0 ? 0 : 1);
        if (newline >= 0) {
          if (mode === "line") emit(true);
          else reset();
        }
      } else {
        const count = Math.min(remaining, chunk.length - offset);
        if (mode === "octets") append(chunk.subarray(offset, offset + count));
        offset += count;
        remaining -= count;
        if (!remaining) {
          if (mode === "octets") emit(false);
          else reset();
        }
      }
    }
  }

  function end() {
    if (mode === "prefix" && prefix) {
      append(Buffer.from(prefix));
      emit(false);
    } else if (mode === "line" && size) {
      emit(true);
    }
    reset();
  }

  return { write, end };
}
