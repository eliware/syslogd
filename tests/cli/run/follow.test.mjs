import { expect, jest, test } from "@jest/globals";
import subject from "../../../src/cli/run/follow.mjs";

test("removes history pagination and stops on denied access", async () => {
  const params = new URLSearchParams("before=old&q=test");
  const error = Object.assign(Error(), { status: 403 });
  const get = jest.fn().mockRejectedValue(error);
  const wait = jest.fn();
  await expect(subject({ params, cursor: "latest", get, print: jest.fn(), wait })).rejects.toBe(
    error,
  );
  expect(params.toString()).toBe("q=test&cursor=latest");
  expect(wait).not.toHaveBeenCalled();
});
