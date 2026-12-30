// A look is one whole number that packs six choices, which keeps it easy to share and store.
// The original nine body indices keep their historical mixed-radix encoding. New bodies
// get separate, contiguous banks, so adding a body never changes saved looks or demo avatars.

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

const LEGACY_BODIES = 9;
const APPEARANCE_PARTS = PARTS.slice(1);
const APPEARANCES = APPEARANCE_PARTS.reduce((product, { count }) => product * count, 1);
const LEGACY_LOOKS = LEGACY_BODIES * APPEARANCES;

export const LOOKS = BODIES.length * APPEARANCES;
type Choices = [body: number, colour: number, eyes: number, mouth: number, extra: number, pattern: number];

export function unpack(look: number): Choices {
  // Incoming rooms may contain an ID from a newer release; use an old valid look as a fallback.
  if (!isLook(look)) look = Number.isSafeInteger(look) && look >= 0 ? look % LEGACY_LOOKS : 0;
  let body: number;
  let appearance: number;
  if (look < LEGACY_LOOKS) {
    body = look % LEGACY_BODIES;
    appearance = Math.floor(look / LEGACY_BODIES);
  } else {
    const extension = look - LEGACY_LOOKS;
    body = LEGACY_BODIES + Math.floor(extension / APPEARANCES);
    appearance = extension % APPEARANCES;
  }
  const choices = APPEARANCE_PARTS.map(({ count }) => {
    const choice = appearance % count;
    appearance = Math.floor(appearance / count);
    return choice;
  });
  return [body, ...choices] as Choices;
}

export const pack = (choices: number[]) => {
  const body = choices[0] ?? 0;
  const appearance = APPEARANCE_PARTS.reduceRight(
    (look, { count }, part) => look * count + (choices[part + 1] ?? 0),
    0,
  );
  return body < LEGACY_BODIES
    ? appearance * LEGACY_BODIES + body
    : LEGACY_LOOKS + (body - LEGACY_BODIES) * APPEARANCES + appearance;
};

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
