import { test, expect } from "vitest";
import translations from "../i18n/translations.json";
import { catalog, fits, packs, suggestions } from "./packs";
import { decide } from "./commands";
import { apply, startLineUp } from "./moves";
import { newGame, sanitize, turnOf } from "./state";
import type { Game } from "./state";
import { actualOrder, highlights } from "./recap";
import { chance, rating } from "./scoring";

test("each translated question belongs to one theme, with three suggestions per pack", () => {
  const ids = catalog.map((q) => q.id).sort((a, b) => a - b);
  for (const lang of Object.values(translations)) expect(ids).toEqual(lang.ideas.map((_, i) => i));
  for (const pack of packs) {
    const first = suggestions(pack, 0, []).map((q) => q.id);
    expect(new Set(first).size).toBe(3);
    expect(suggestions(pack, 0, first)[0]!.id).not.toBeOneOf(first);
  }
  expect(suggestions("office", 12, []).every((q) => q.level === 1)).toBe(true);
  expect(fits(7, 101)).toBe(false);
  expect(fits(7, 100)).toBe(true);
  expect(fits(27, -4.5)).toBe(true);
  expect(fits(27, Infinity)).toBe(false);
});

test("tie-adjusted baseline is exact for small hands and stable for large hands", () => {
  expect(chance([1, 2, 3])).toBeUndefined();
  expect(chance([0, 0, 0, 1])).toBe(3.25);
  const large = [1, 2, 2, 3, 3, 3, 4, 5, 6];
  expect(chance(large)).toEqual(chance(large.reverse()));
  expect(rating([[3, 4, 3.25]]).key).toBe("ratingLuck");
});

const a = "p000001",
  b = "p000002",
  c = "p000003";
const players = [a, b, c];
const people = players.map((id) => ({ id, name: id, look: 1, answered: true, away: false, passed: false }));
const answered: Game = {
  ...newGame(),
  phase: "answer",
  question: "?",
  admin: a,
  asker: a,
  players,
  mode: "parallel",
  moderated: true,
};
const start = apply(answered, startLineUp(answered, people, 1)!);
const move = (game: Game, id: string, command: unknown) => decide(game, id, command, people, () => false);
const vote = (value: number, answer: number) => ({ kind: "estimate", value, answer, questionNo: start.questionNo });
test("parallel estimates survive a round trip, lock once and resolve ties by turn order", () => {
  expect(turnOf(start)).toBeNull();
  expect(move(start, a, vote(101, 2))).toBeNull();
  expect(move(start, a, { ...vote(5, 2), questionNo: 77 })).toBeNull();
  const first = sanitize(apply(start, move(start, c, vote(90, 5))!))!;
  expect(move(first, c, vote(10, 8))).toBeNull();
  const second = apply(first, move(first, b, vote(90, 4))!);
  expect(move(second, a, { kind: "finish" })).toBeNull();
  const result = sanitize(apply(second, move(second, a, vote(10, 4))!))!;
  expect(result.line).toEqual([b, c, a]);
  expect(actualOrder(result)).toEqual([c, b, a]);
  expect(result.phase).toBe("reveal");
  expect(move(result, b, { kind: "step" })).toBeNull();
  expect(move(result, a, { kind: "next" })).toBeNull();
  expect(move(result, a, { kind: "step" })).toEqual({ step: 1 });
  expect(move({ ...result, step: 4 }, a, { kind: "next" })).toEqual({ phase: "over" });
  expect(move({ ...result, step: 4 }, c, { kind: "next" })).toBeNull();
});
test("prediction highlights accept both sides of a tie and ignore self-votes", () => {
  const game: Game = {
    ...start,
    phase: "reveal",
    mode: "predict",
    line: players,
    entries: Object.fromEntries(people.map((p) => [p.id, { ...p, answer: 1 }])),
  };
  const stats = highlights([{ game, predictions: { [b]: { [c]: 2, [b]: 0 }, [c]: { [b]: 0 } } }]);
  expect(stats.match.count).toBe(3);
  expect(stats.pair).toEqual([b, c]);
  expect(stats.winner?.hits).toBe(1);
  expect(stats.surprise).toBeNull();
});
