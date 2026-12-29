// The reveal at the end of a round, as a series of steps that every page plays by itself:
// first the numbers from the bottom up, then the names that are out of place, then the points one by one.

import { inOrder } from "./scoring";
import type { Game, PlayerId } from "./state";

type Line = Pick<Game, "line" | "entries">;

export interface Reveal {
  stage: "numbers" | "outliers" | "counting" | "done";
  /** Whose number is showing. */
  shown: Set<PlayerId>;
  /** Names already marked as out of place. */
  outliers: Set<PlayerId>;
  /** Names that have already scored their point. */
  counted: Set<PlayerId>;
}

/** What to show after this many steps. */
export function revealAt(game: Line, step: number): Reveal {
  const bottomUp = [...game.line].reverse();
  const { fitting, unfitting, countingFrom, end } = plan(game);
  const stage =
    step >= end ? "done" : step <= bottomUp.length ? "numbers" : step <= countingFrom ? "outliers" : "counting";
  return {
    stage,
    shown: new Set(bottomUp.slice(0, step)),
    outliers: new Set(step >= countingFrom && step > bottomUp.length ? unfitting : []),
    counted: new Set(fitting.slice(0, Math.max(0, step - countingFrom))),
  };
}

/** Milliseconds until the next step, or null at the end. Bigger groups go faster. */
export function pauseAfter(game: Line, step: number): number | null {
  const size = game.line.length;
  const { countingFrom, end } = plan(game);
  if (step >= end) return null;
  if (step < size) return Math.min(800, 6000 / size);
  if (step === size) return 1000; // a moment to look at the whole line
  if (step === countingFrom) return 1700; // a moment to see who slid out
  return Math.min(550, 4000 / size);
}

function plan({ line, entries }: Line) {
  const correct = line.length > 1 ? inOrder(line, entries) : new Set<PlayerId>(); // nobody scores alone
  const fitting = [...line].reverse().filter((id) => correct.has(id));
  const unfitting = line.length > 1 ? line.filter((id) => !correct.has(id)) : [];
  const countingFrom = line.length + (unfitting.length ? 1 : 0);
  return { fitting, unfitting, countingFrom, end: countingFrom + fitting.length };
}
