import assert from "node:assert/strict";
import { test } from "vitest";
import { LOOKS, changePart, pack, unpack } from "./look";

test("looks survive packing, and changing a part wraps around", () => {
  for (const look of [0, 1, 12345, LOOKS - 1]) assert.equal(pack(unpack(look)), look);
  assert.equal(changePart(changePart(0, 2, -1), 2, 1), 0);
});
