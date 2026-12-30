// The parts that creatures are made of, drawn in a box of 100 by 100. Hats may stick out at the top.

import type { CSSProperties, ReactNode } from "react";

export const INK = "#23150d";
const ROSE = "#ff5d8f";
const GOLD = "#ffd94a";
const DARK = "#33303f";

const Stroke = ({ d, width = 4, colour = INK }: { d: string; width?: number; colour?: string }) => (
  <path d={d} fill="none" stroke={colour} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
);
/** A filled shape; `outline` 0 leaves out the dark edge. */
const Shape = ({ d, colour = INK, outline = 0 }: { d: string; colour?: string; outline?: number }) => (
  <path d={d} fill={colour} stroke={outline ? INK : "none"} strokeWidth={outline} strokeLinejoin="round" />
);
const Dot = ({
  x,
  y,
  r,
  colour = INK,
  outline = 0,
}: {
  x: number;
  y: number;
  r: number;
  colour?: string;
  outline?: number;
}) => <circle cx={x} cy={y} r={r} fill={colour} stroke={outline ? INK : "none"} strokeWidth={outline} />;
/** Looks slightly towards the middle. */
const Eye = ({ x, y, r, pupil = r / 2 }: { x: number; y: number; r: number; pupil?: number }) => (
  <>
    <Dot x={x} y={y} r={r} colour="#fff" />
    <circle
      className="creaturePupil"
      cx={x}
      cy={y}
      r={pupil}
      fill={INK}
      style={
        {
          "--rest-x": `${2 * Math.sign(50 - x)}px`,
          "--pupil-travel": `${r - pupil - 1}px`,
        } as CSSProperties
      }
    />
  </>
);
const TwoEyes = ({ y = 46, r = 11 }: { y?: number; r?: number }) => (
  <>
    <Eye x={r > 10 ? 36 : 35} y={y} r={r} />
    <Eye x={r > 10 ? 64 : 65} y={y} r={r} />
  </>
);

export const BODIES = [
  "M12 96V50a38 38 0 0 1 76 0v46q-10-9-19 0-10-9-19 0-10-9-19 0-9-9-19 0Z",
  "M50 12c30 0 44 34 42 60-1 18-14 24-42 24S9 90 8 72C6 46 20 12 50 12Z",
  "M20 34 14 8l22 14h28L86 8l-6 26c10 14 10 62-6 62H26C10 96 10 48 20 34Z",
  "M20 32a13 13 0 1 1 17-16q13-4 26 0a13 13 0 1 1 17 16q10 15 10 34 0 30-40 30T10 66q0-19 10-34Z",
  "M22 14h56q12 0 12 12v52q0 10-10 10h-6v8H60v-8H40v8H26v-8h-6q-10 0-10-10V26q0-12 12-12Z",
  "M38 22A13.5 13.5 0 0 1 62 22A13.5 13.5 0 0 1 80 37A13.5 13.5 0 0 1 84 60A13.5 13.5 0 0 1 72 80A13.5 13.5 0 0 1 50 88A13.5 13.5 0 0 1 28 80A13.5 13.5 0 0 1 16 60A13.5 13.5 0 0 1 20 37A13.5 13.5 0 0 1 38 22Z",
  "M50 4q7 18 23 31 17 16 17 32c0 21-16 29-40 29S10 88 10 67q0-16 17-32Q43 22 50 4Z",
  "M50 8l9 9 12-7 4 13 14 0-1 14 11 8-8 11 8 11-11 8 2 14-13 1-4 6H27l-4-6-13-1 2-14-11-8 8-11-8-11 11-8-1-14 14 0 4-13 12 7Z",
  "M12 50a38 38 0 0 1 76 0q0 14 7 26 2 10-7 12-8 0-11-12-1 20-11 20-8 0-8-15-1 15-8 15t-8-15q0 15-8 15-10 0-11-20-3 12-11 12-9-2-7-12 7-12 7-26Z",
  // rabbit: a narrow forehead between two long ears
  "M18 45Q8 31 16 13 22-4 32 8 42 17 42 31Q50 28 58 31 58 17 68 8 78-4 84 13 92 31 82 45 93 58 88 78 83 96 50 96 17 96 12 78 7 58 18 45Z",
  // frog: raised brows, broad cheeks and little feet
  "M12 47Q11 35 17 29a17 17 0 0 1 32-9h2a17 17 0 0 1 32 9q6 6 5 18 12 5 10 24-1 13-15 17l3 5q-5 5-23 1H37q-18 4-23-1l3-5Q3 84 2 71 0 52 12 47Z",
  // mushroom: a wide cap and a rounded foot
  "M50 10C74 10 94 27 96 44Q97 53 73 55L79 82Q81 96 50 96T21 82l6-27Q3 53 4 44C6 27 26 10 50 10Z",
  // bat: pointed ears and scalloped wings
  "M22 39 21 9l21 14h16L79 9l-1 30Q87 30 98 32L94 78Q82 65 75 84L70 78Q65 96 50 96T30 78l-5 6Q18 65 6 78L2 32Q13 30 22 39Z",
  // axolotl: leafy external gills and a rounded face
  "M25 29Q24 12 50 12t25 17Q90 12 96 18 99 24 83 39 100 35 98 46 97 55 84 55 98 61 91 69 83 75 77 65 86 83 74 92 62 96 50 96T26 92Q14 83 23 65 17 75 9 69 2 61 16 55 3 55 2 46 0 35 17 39 1 24 4 18 10 12 25 29Z",
];

/** A small silhouette detail for the newer creatures, tinted with the player's colour. */
export const BODY_DETAILS: Readonly<Record<number, () => ReactNode>> = {
  9: () => (
    <g fill="#fff" opacity={0.28}>
      <path d="M22 16q5-10 10 0 6 11 5 20l-8 3q-12-12-7-23ZM78 16q-5-10-10 0-6 11-5 20l8 3q12-12 7-23Z" />
    </g>
  ),
  10: () => (
    <g fill="#fff" opacity={0.22}>
      <ellipse cx={20} cy={62} rx={8} ry={5} />
      <ellipse cx={80} cy={62} rx={8} ry={5} />
    </g>
  ),
  11: () => (
    <g fill="#fff" opacity={0.26}>
      <path d="M27 55q23 3 46 0l6 27q2 14-29 14T21 82Z" />
      <circle cx={29} cy={34} r={5} />
      <circle cx={67} cy={28} r={7} />
      <circle cx={83} cy={43} r={3.5} />
    </g>
  ),
  12: () => (
    <g fill="#000" opacity={0.14}>
      <path d="M22 39 8 39l3 24q9-4 17 8-7-16-6-32ZM78 39l14 0-3 24q-9-4-17 8 7-16 6-32Z" />
      <path d="m27 20 12 9-11 5ZM73 20l-12 9 11 5Z" />
    </g>
  ),
  13: () => (
    <g fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity={0.4}>
      <path d="M20 30l-9-8M17 45l-9-1M19 58l-7 6M80 30l9-8M83 45l9-1M81 58l7 6" />
    </g>
  ),
};

export const COLOURS = [
  "#d4006f",
  "#1660e8",
  "#7436f0",
  "#00786c",
  "#ffe9bd",
  "#b3122e",
  "#6b4231",
  "#b84300",
  "#00708a",
  "#ffb3d1",
  "#9be8c4",
  "#3a3550",
];
/** Positions in COLOURS that need dark text. */
export const PALE_COLOURS = [4, 9, 10];

/** Eyes get the body colour, for lids. */
export const EYES: ((colour: string) => ReactNode)[] = [
  () => <TwoEyes />,
  // one big eye
  () => <Eye x={50} y={44} r={17} pupil={8} />,
  // three eyes
  () => (
    <>
      <Eye x={29} y={48} r={9} />
      <Eye x={50} y={40} r={10} />
      <Eye x={71} y={48} r={9} />
    </>
  ),
  // sleepy
  (colour) => (
    <>
      <TwoEyes />
      <Shape d="M24 45a12 12 0 0 1 24 0ZM52 45a12 12 0 0 1 24 0Z" colour={colour} />
      <Stroke d="M25 45h22M53 45h22" width={3} />
    </>
  ),
  // cross
  () => (
    <>
      <TwoEyes y={47} />
      <Stroke d="M24 33l20 7M76 33l-20 7" width={5} />
    </>
  ),
  // one bigger than the other
  () => (
    <>
      <Eye x={34} y={45} r={14} pupil={5} />
      <Eye x={66} y={48} r={9} pupil={5} />
    </>
  ),
  // lashes
  () => (
    <>
      <TwoEyes />
      <Stroke d="M27 38l-6-5M33 34l-3-7M73 38l6-5M67 34l3-7" width={3} />
    </>
  ),
  // glasses
  () => (
    <>
      <TwoEyes r={10} />
      <g fill="none" stroke={INK} strokeWidth={4}>
        <circle cx={35} cy={46} r={14} />
        <circle cx={65} cy={46} r={14} />
        <path d="M49 45h2M21 44l-7-3M79 44l7-3" />
      </g>
    </>
  ),
  // sunglasses
  () => (
    <>
      <Shape d="M18 38h64l-3 15q-2 6-10 6-9 0-12-8l-3-7h-8l-3 7q-3 8-12 8-8 0-10-6Z" />
      <Stroke d="M27 44l5 0M61 44l5 0" width={3} colour="#fff" />
    </>
  ),
];

export const ClosedEyes = () => <Stroke d="M29 48q7 6 14 0M57 48q7 6 14 0" />;
export const SmallMouth = () => <ellipse cx={50} cy={71} rx={6} ry={8} fill={INK} />;

export const MOUTHS: (() => ReactNode)[] = [
  // laughing
  () => <Shape d="M36 65h28q-2 14-14 14T36 65Z" />,
  // smiling
  () => <Stroke d="M40 68q10 8 20 0" />,
  // teeth
  () => (
    <>
      <Shape d="M33 64h34v6q0 9-9 9H42q-9 0-9-9Z" colour="#fff" outline={3} />
      <Stroke d="M44 64v14M56 64v14M34 71h32" width={2} />
    </>
  ),
  // tongue
  () => (
    <>
      <Shape d="M36 65h28q-2 12-14 12T36 65Z" />
      <Shape d="M46 71h12v8a6 6 0 0 1-12 0Z" colour="#ff6f91" />
    </>
  ),
  // fangs
  () => (
    <>
      <Shape d="M36 65h28q-2 13-14 13T36 65Z" />
      <Shape d="M40 65h7l-3.5 7ZM53 65h7l-3.5 7Z" colour="#fff" />
    </>
  ),
  () => <SmallMouth />,
  // moustache
  () => (
    <>
      <Shape
        d="M50 64q-6-6-13-1-6 5-13 0 2 14 14 13 9 0 12-7 3 7 12 7 12 1 14-13-7 5-13 0-7-5-13 1Z"
        colour="#4a2c1a"
      />
      <Stroke d="M45 80q5 3 10 0" width={3} />
    </>
  ),
];

/** Brief result expressions; eye choices (including glasses) stay intact. */
export function ReactionMouth({ reaction }: { reaction: "happy" | "sad" }) {
  return reaction === "happy" ? (
    <>
      <Shape d="M32 63h36Q66 81 50 81T32 63Z" />
      <Shape d="M40 76q10-10 20 0-5 5-10 5t-10-5Z" colour={ROSE} />
      <Shape d="M34 64h32l-2 5H36Z" colour="#fff" />
    </>
  ) : (
    <Stroke d="M38 73q12-15 24 0" width={4.5} />
  );
}

export const EXTRAS: (() => ReactNode)[] = [
  () => null,
  // party hat
  () => (
    <>
      <Shape d="M50-20 66 16H34Z" colour={ROSE} outline={3} />
      <Stroke d="M41 2l15 6M37 10l12 5" width={3} colour="#fff" />
      <Dot x={50} y={-20} r={5} colour={GOLD} outline={3} />
    </>
  ),
  // top hat
  () => (
    <>
      <Shape d="M32 12V-14h36v26Z" colour={DARK} outline={3} />
      <Shape d="M20 10h60v7H20Z" colour={DARK} outline={3} />
      <Shape d="M32 2h36v7H32Z" colour={ROSE} />
    </>
  ),
  // bow
  () => (
    <>
      <Shape d="M70 14 54 4v20ZM70 14l16-10v20Z" colour={ROSE} outline={3} />
      <Dot x={70} y={14} r={5} colour={GOLD} outline={3} />
    </>
  ),
  // flower
  () => (
    <>
      {[0, 72, 144, 216, 288].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 74 14)`}>
          <Dot x={74} y={6} r={7} colour="#fff" outline={2.5} />
        </g>
      ))}
      <Dot x={74} y={14} r={6} colour={GOLD} outline={2.5} />
    </>
  ),
  // propeller cap
  () => (
    <>
      <Shape d="M24 18q0-22 26-22t26 22Z" colour={GOLD} outline={3} />
      <Shape d="M41 18q-2-20 9-22 11 2 9 22Z" colour="#1660e8" outline={3} />
      <Stroke d="M50-4v-8" />
      <Shape d="M50-12q-12-8-24 0 12 6 24 0ZM50-12q12-8 24 0-12 6-24 0Z" colour={ROSE} outline={3} />
    </>
  ),
  // woolly hat
  () => (
    <>
      <Shape d="M22 20q0-28 28-28t28 28Z" colour="#00a38f" outline={3} />
      <Shape d="M18 15h64v10H18Z" colour="#fff" outline={3} />
      <Dot x={50} y={-11} r={7} colour="#fff" outline={3} />
    </>
  ),
  // headphones
  () => (
    <>
      <Stroke d="M12 46C10-8 90-8 88 46" width={6} />
      <Shape d="M4 38h12v24H4ZM84 38h12v24H84Z" colour={ROSE} outline={3} />
    </>
  ),
  // feelers
  () => (
    <>
      <Stroke d="M38 14Q34-2 24-8M62 14Q66-2 76-8" />
      <Dot x={23} y={-10} r={6} colour={GOLD} outline={3} />
      <Dot x={77} y={-10} r={6} colour={GOLD} outline={3} />
    </>
  ),
  // halo
  () => (
    <>
      <ellipse cx={50} cy={-8} rx={24} ry={6} fill="none" stroke={INK} strokeWidth={9} />
      <ellipse cx={50} cy={-8} rx={24} ry={6} fill="none" stroke={GOLD} strokeWidth={5} />
    </>
  ),
  // crown
  () => (
    <>
      <Shape d="M28 16 24-10l14 11L50-14 62 1l14-11-4 26Z" colour={GOLD} outline={3} />
      <Dot x={50} y={7} r={3.5} colour={ROSE} />
    </>
  ),
  // pirate hat
  () => (
    <>
      <Shape d="M14 14Q22-14 50-14t36 28Q66 17 50 17T14 14Z" colour={DARK} outline={3} />
      <Dot x={50} y={-6} r={4} colour="#fff" />
      <Stroke d="M43 0l14-4M43-4l14 4" width={2.5} colour="#fff" />
    </>
  ),
];

const SPOTS = [
  [18, 30],
  [80, 26],
  [50, 28],
  [16, 66],
  [84, 68],
  [30, 88],
  [68, 90],
  [50, 92],
] as const;

/** Cut to the shape of the body, in translucent white. */
export const PATTERNS: (() => ReactNode)[] = [
  () => null,
  // spots
  () => SPOTS.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r={6} />),
  // stripes
  () => <path d="M0 18h100v8H0ZM0 82h100v8H0ZM0 60h26v8H0ZM74 60h26v8H74Z" />,
  // belly
  () => <ellipse cx={50} cy={92} rx={26} ry={22} />,
  // zigzag
  () => <path d="M12 0l14 30L40 0ZM60 0l14 30L88 0ZM0 100l14-24 14 24ZM36 100l14-18 14 18ZM72 100l14-24 14 24Z" />,
];
