import { expect, jest, test } from "@jest/globals";
import readCaFile from "../../../src/backend/syslog/ca-file.mjs";

test("reads the configured CA file", () => {
  const readFile = jest.fn(() => "certificate");
  expect(readCaFile("/certs/db.pem", readFile)).toBe("certificate");
  expect(readFile).toHaveBeenCalledWith("/certs/db.pem");
});

test("uses the default file reader", () => {
  expect(readCaFile("package.json")).toBeInstanceOf(Buffer);
});

test("hides CA file system errors", () => {
  expect(() =>
    readCaFile("/private/path.pem", () => {
      throw new Error("unavailable");
    }),
  ).toThrow("Could not read MYSQL_TLS_CA_FILE");
});
