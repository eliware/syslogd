import { readFileSync } from "node:fs";

export default function readCaFile(path, readFile = readFileSync) {
  try {
    return readFile(path);
  } catch {
    throw new Error("Could not read MYSQL_TLS_CA_FILE");
  }
}
