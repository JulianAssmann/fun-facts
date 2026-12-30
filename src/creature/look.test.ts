import assert from "node:assert/strict";
import { test } from "vitest";
import { LOOKS, changePart, pack, unpack } from "./look";

test("looks survive packing, and changing a part wraps around", () => {
  for (const look of [0, 1, 12345, LOOKS - 1]) assert.equal(pack(unpack(look)), look);
  assert.equal(changePart(changePart(0, 2, -1), 2, 1), 0);
});

test("every historical creature keeps its exact saved ID when bodies are added", () => {
  const originalCounts = [9, 12, 9, 7, 12, 5];
  const oldTotal = originalCounts.reduce((a, b) => a * b, 1);
  // Cover every historical body, colour, eye, mouth, accessory and pattern.
  for (let id = 0; id < oldTotal; id++) {
    let n = id;
    const expected = originalCounts.map((count) => {
      const choice = n % count;
      n = Math.floor(n / count);
      return choice;
    });
    const actual = unpack(id);
    if (actual.some((choice, part) => choice !== expected[part]) || pack(expected) !== id) {
      assert.fail(`Historical look ${id} changed`);
    }
  }
  for (let id = oldTotal; id < LOOKS; id++) {
    const choices = unpack(id);
    if (choices[0] < 9 || pack(choices) !== id) assert.fail(`Extended look ${id} did not round-trip`);
  }
  assert.equal(changePart(changePart(8, 0, 1), 0, -1), 8);
  assert.deepEqual(unpack(LOOKS + 1), unpack((LOOKS + 1) % oldTotal));
});
