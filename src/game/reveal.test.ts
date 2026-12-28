import assert from "node:assert/strict";
import { test } from "vitest";
import { pauseAfter, revealAt } from "./reveal";
import { newGame } from "./state";
import type { Game } from "./state";

/** A finished line from most to least, with ids a, b, c and so on. */
const revealed = (...answers: number[]): Game => {
  const line = answers.map((_, i) => String.fromCharCode(97 + i));
  const entries = Object.fromEntries(line.map((id, i) => [id, { name: id, look: 0, answer: answers[i]! }]));
  return { ...newGame(), phase: "reveal", line, entries };
};
const play = (game: Game) => {
  const steps = [];
  for (let step = 0; ; step++) {
    const { stage, shown, outliers, counted } = revealAt(game, step);
    steps.push([stage, [...shown].join(""), [...outliers].join(""), [...counted].join("")]);
    if (pauseAfter(game, step) === null) return steps;
  }
};

test("numbers from the bottom, then who is out of place, then the points", () => {
  assert.deepEqual(play(revealed(9, 1, 5)), [
    ["numbers", "", "", ""],
    ["numbers", "c", "", ""],
    ["numbers", "cb", "", ""],
    ["numbers", "cba", "", ""],
    ["outliers", "cba", "c", ""],
    ["counting", "cba", "c", "b"],
    ["done", "cba", "c", "ba"],
  ]);
});

test("a perfect line goes straight to the points", () => {
  const stages = play(revealed(3, 2)).map(([stage]) => stage);
  assert.deepEqual(stages, ["numbers", "numbers", "numbers", "counting", "done"]);
});

test("nobody scores alone, and an empty line ends at once", () => {
  assert.deepEqual(play(revealed(3)).at(-1), ["done", "a", "", ""]);
  assert.deepEqual(play(revealed()), [["done", "", "", ""]]);
});

test("even the largest group is done in reasonable time", () => {
  const game = revealed(...Array.from({ length: 12 }, (_, i) => 12 - i));
  let total = 0;
  for (let step = 0; ; step++) {
    const pause = pauseAfter(game, step);
    if (pause === null) break;
    total += pause;
  }
  assert.ok(total < 13_000, `${total} ms`);
});
