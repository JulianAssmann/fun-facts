import assert from "node:assert/strict";
import { test } from "vitest";
import { automaticRounds, compare, newGame, sanitize } from "./state";
import type { Game } from "./state";

test("everyone goes first equally often", () => {
  assert.equal(automaticRounds(1), 6);
  for (let count = 2; count <= 12; count++) {
    assert.ok(automaticRounds(count) >= 6);
    assert.equal(automaticRounds(count) % count, 0);
  }
});

test("damaged or hostile state is dropped", () => {
  assert.ok(sanitize(newGame()));
  const bad = [
    null,
    "game",
    {},
    { ...newGame(), version: -1 },
    { ...newGame(), phase: "cheat" },
    { ...newGame(), phase: "place" },
    { ...newGame(), players: ["__proto__"] },
    { ...newGame(), history: [[5, 2]] },
    { ...newGame(), line: ["paaaaaaaa"] },
  ];
  for (const raw of bad) assert.equal(sanitize(raw), null);
});

test("unknown fields and control characters don't get through", () => {
  const game = { ...newGame(), phase: "answer", players: ["paaaaaaaa"], question: " How\u0000 many? ", extra: 1 };
  const clean = sanitize(game);
  assert.ok(clean);
  assert.equal(clean.question, "How many?");
  assert.ok(!("extra" in clean));
});

test("all pages agree on the newest state", () => {
  const a = newGame();
  const b: Game = { ...a, asker: "pbbbbbbbb" };
  assert.ok(compare({ ...a, version: 2 }, b) > 0);
  assert.equal(Math.sign(compare(a, b)), -Math.sign(compare(b, a)));
  assert.equal(compare(a, { ...a }), 0);
});

test("long questions survive, and line breaks become spaces", () => {
  const question = "Wie viele ".repeat(80).trim() + "?";
  const base: Game = { ...newGame(), phase: "answer", players: ["paaaaaaaa"] };
  assert.equal(sanitize({ ...base, question })?.question, question);
  assert.equal(sanitize({ ...base, question: "Wie\nviele?" })?.question, "Wie viele?");
});
