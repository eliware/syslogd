import { test, expect } from "@jest/globals";
import levels from "../../src/frontend/levels.mjs";
test("maps severity codes", () => expect(levels[4][0]).toBe("Error"));
