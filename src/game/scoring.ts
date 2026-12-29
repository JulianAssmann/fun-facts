import type { TextKey } from "../i18n";
import type { Entry, PlayerId, RoundResult } from "./state";

/**
 * The names that are in the right order: the longest run from most to least.
 * Everyone else is out of place. Equal answers are always fine.
 */
export function inOrder(line: PlayerId[], entries: Record<PlayerId, Entry>): Set<PlayerId> {
  const answerOf = (id: PlayerId) => entries[id]?.answer ?? 0;
  const runs: PlayerId[][] = []; // the longest run that ends with each name
  for (const id of line) {
    const before = runs.filter((run) => answerOf(run.at(-1)!) >= answerOf(id));
    runs.push([...longest(before), id]);
  }
  return new Set(longest(runs));
}

const longest = (runs: PlayerId[][]) => runs.reduce((a, b) => (b.length > a.length ? b : a), []);

/** Average points for 0 to 12 names in random order. */
const LUCK = [0, 1, 1.5, 2, 2.42, 2.79, 3.14, 3.47, 3.77, 4.06, 4.33, 4.6, 4.85];

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

export const points = (history: RoundResult[]) => sum(history.map(([scored]) => scored));
export const maxPoints = (history: RoundResult[]) => sum(history.map(([, size]) => size));

/** Rates only what goes beyond luck, since small groups score a lot by guessing. */
export function rating(history: RoundResult[]): { key: TextKey; percent: number } {
  const scored = points(history);
  const max = maxPoints(history);
  if (!max) return { key: "ratingNone", percent: 0 };
  const luck = sum(history.map(([, size, expected]) => expected ?? LUCK[size] ?? 0));
  const skill = (scored - luck) / (max - luck || 1);
  const percent = Math.round((100 * scored) / max);
  if (scored === max) return { key: "ratingFlawless", percent };
  if (skill >= 0.6) return { key: "ratingGreat", percent };
  if (skill >= 0.25) return { key: "ratingGood", percent };
  if (skill >= 0.05) return { key: "ratingLow", percent };
  return { key: "ratingLuck", percent };
}

/** Conditional chance baseline. Enumerate small hands and sample larger tied hands reproducibly. */
export function chance(values: number[]): number | undefined {
  if (new Set(values).size === values.length) return undefined;
  const xs = [...values].sort((a, b) => a - b);
  const score = () => {
    const tails: number[] = [];
    for (const value of xs) {
      const at = tails.findIndex((last) => last < value);
      tails[at < 0 ? tails.length : at] = value;
    }
    return tails.length;
  };
  let total = 0,
    count = 0;
  const swap = (i: number, j: number) => {
    [xs[i], xs[j]] = [xs[j]!, xs[i]!];
  };
  function visit(i: number) {
    if (i === xs.length) {
      total += score();
      count++;
      return;
    }
    for (let j = i; j < xs.length; j++) {
      swap(i, j);
      visit(i + 1);
      swap(i, j);
    }
  }
  if (xs.length <= 7) visit(0);
  else {
    let seed = 9317;
    for (; count < 2048; count++) {
      for (let i = xs.length - 1; i > 0; i--) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        swap(i, Math.floor((seed / 2 ** 32) * (i + 1)));
      }
      total += score();
    }
  }
  return total / count;
}
