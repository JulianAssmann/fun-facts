// A look is one whole number that packs six choices, which keeps it easy to share and store.
// To add a variant, append it to its list in shapes.tsx. Looks saved earlier then show something else,
// which is harmless.

import type { TextKey } from "../i18n";
import { BODIES, COLOURS, EXTRAS, EYES, MOUTHS, PALE_COLOURS, PATTERNS } from "./shapes";

/** The choices, in the order they are packed. */
export const PARTS: { label: TextKey; count: number }[] = [
  { label: "lookBody", count: BODIES.length },
  { label: "lookColor", count: COLOURS.length },
  { label: "lookEyes", count: EYES.length },
  { label: "lookMouth", count: MOUTHS.length },
  { label: "lookExtra", count: EXTRAS.length },
  { label: "lookPattern", count: PATTERNS.length },
];

export const LOOKS = PARTS.reduce((product, { count }) => product * count, 1);

type Choices = [body: number, colour: number, eyes: number, mouth: number, extra: number, pattern: number];

export function unpack(look: number): Choices {
  const choices = PARTS.map(({ count }) => {
    const choice = look % count;
    look = Math.floor(look / count);
    return choice;
  });
  return choices as Choices;
}

export const pack = (choices: number[]) =>
  PARTS.reduceRight((look, { count }, part) => look * count + (choices[part] ?? 0), 0);

export const randomLook = () => Math.floor(Math.random() * LOOKS);

/** The same look with one part moved on by `step`. */
export const changePart = (look: number, part: number, step: number) =>
  pack(
    unpack(look).map((choice, i) => {
      const count = PARTS[i]!.count;
      return i === part ? (choice + step + count) % count : choice;
    }),
  );

export const isLook = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value < LOOKS;
export const colourOf = (look: number) => COLOURS[unpack(look)[1]]!;
export const isPale = (look: number) => PALE_COLOURS.includes(unpack(look)[1]);
