import { isId, isRecord } from "./state";
import type { Game } from "./state";

export type Picks = Record<string, number>;
export type Predictions = Record<string, Picks>;
export function cleanPicks(raw: unknown): Picks {
  const picks: Picks = {};
  if (isRecord(raw))
    for (const [id, value] of Object.entries(raw)) {
      if (isId(id) && typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 12)
        picks[id] = value;
    }
  return picks;
}
export interface Memory {
  game: Game;
  predictions: Predictions;
}
export function actualOrder(game: Game) {
  return [...game.line].sort((a, b) => game.entries[b]!.answer! - game.entries[a]!.answer!);
}
export function highlights(rounds: Memory[]) {
  const hits = new Map<string, number>();
  const pairs = new Map<string, number>();
  const names = new Map<string, string>();
  let surprise = { distance: 0, id: "", question: "", value: 0 };
  let match = { count: 1, names: [] as string[], value: 0 };
  for (const { game, predictions } of rounds) {
    const actual = actualOrder(game);
    if (actual.length < 2) continue;
    for (const [rank, id] of game.line.entries()) {
      const entry = game.entries[id]!;
      names.set(id, entry.name);
      const positions = actual.flatMap((other, i) => (game.entries[other]!.answer === entry.answer ? [i] : []));
      const distance = Math.min(...positions.map((i) => Math.abs(i - rank)));
      if (distance > surprise.distance) surprise = { distance, id, question: game.question, value: entry.answer! };
      if (positions.length > match.count)
        match = {
          count: positions.length,
          names: positions.map((i) => game.entries[actual[i]!]!.name),
          value: entry.answer!,
        };
    }
    // Judge each prediction against the answers already in the line at that turn, accepting tied positions.
    for (const [who, picks] of Object.entries(predictions)) {
      if (!game.line.includes(who)) continue;
      for (const [target, at] of Object.entries(picks)) {
        const turn = game.order.indexOf(target);
        if (turn < 1 || target === who) continue;
        const answer = game.entries[target]!.answer!;
        const previous = game.order.slice(0, turn).map((id) => game.entries[id]!.answer!);
        if (at < previous.filter((n) => n > answer).length || at > previous.filter((n) => n >= answer).length) continue;
        hits.set(who, (hits.get(who) ?? 0) + 1);
        const key = who + "/" + target;
        pairs.set(key, (pairs.get(key) ?? 0) + 1);
      }
    }
  }
  const winner = [...hits].sort((a, b) => b[1] - a[1])[0];
  let pair: string[] = [];
  let best = 0;
  for (const [key, n] of pairs) {
    const [a, b] = key.split("/") as [string, string];
    const mutual = Math.min(n, pairs.get(b + "/" + a) ?? 0);
    if (mutual > best) {
      best = mutual;
      pair = [names.get(a)!, names.get(b)!];
    }
  }
  return {
    winner: winner ? { name: names.get(winner[0]), hits: winner[1] } : null,
    pair,
    match,
    surprise: surprise.distance ? { ...surprise, name: names.get(surprise.id) } : null,
  };
}
