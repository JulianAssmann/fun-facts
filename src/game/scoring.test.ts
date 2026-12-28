import assert from "node:assert/strict";
import { test } from "vitest";
import { inOrder, rating } from "./scoring";

const score = (...answers: number[]) => {
  const entries = Object.fromEntries(answers.map((answer, i) => [String(i), { name: "", look: 0, answer }]));
  return inOrder(Object.keys(entries), entries).size;
};

test("points are the names that fit the order from most to least", () => {
  assert.equal(score(9, 5, 1), 3);
  assert.equal(score(3, 1, 2), 2);
  assert.equal(score(1, 2, 3), 1);
  assert.equal(score(4, 4, 4), 3, "equal answers are fine");
  assert.equal(score(), 0);
});

test("the rating ignores what luck alone would score", () => {
  assert.equal(rating([]).key, "ratingNone");
  assert.equal(rating([[3, 3]]).key, "ratingFlawless");
  assert.equal(
    rating([
      [1, 2],
      [2, 2],
    ]).key,
    "ratingLuck",
    "75% with two players is a coin flip",
  );
  assert.equal(rating([[6, 8]]).key, "ratingGood");
});
