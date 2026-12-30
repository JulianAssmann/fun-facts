// Accessory and face anchors in the same 100×100 coordinate space as BODIES.
// Keep these rows in body-index order: packed looks must remain compatible.
type Pair = readonly [number, number];
type Anchor = readonly [x: number, y: number, scale: number];
interface BodyFit {
  /** Lower edge of a centred hat, and its horizontal scale. */
  hat: Pair;
  /** Pin for bows and flowers on the right shoulder/ear. */
  pin: Anchor;
  /** Feeler roots sit on the head, not above it. */
  feelers: Pair;
  /** Headphone cup height and head width relative to the original drawing. */
  headphones: Pair;
  /** Halo centre height and width. A deliberate gap above the silhouette. */
  halo: Pair;
  /** Face centre y, and width. */
  face: readonly [y: number, width: number, height?: number];
}

export const BODY_FITS: readonly BodyFit[] = [
  // ghost
  { hat: [22, 1], pin: [72, 24, 0.93], feelers: [21, 1], headphones: [46, 1], halo: [-5, 1], face: [47, 1] },
  // blob
  { hat: [23, 0.95], pin: [70, 25, 0.92], feelers: [22, 0.95], headphones: [50, 1], halo: [-5, 1], face: [48, 0.96] },
  // cat: hats sit between the ears; clips go on an ear
  { hat: [27, 0.7], pin: [76, 19, 0.85], feelers: [26, 0.85], headphones: [48, 0.93], halo: [-9, 1], face: [49, 0.96] },
  // bear: leave the round ears visible
  { hat: [23, 0.76], pin: [78, 20, 0.87], feelers: [22, 0.9], headphones: [48, 1], halo: [-10, 1], face: [49, 0.96] },
  // robot: flat, broad top
  { hat: [17, 1.03], pin: [79, 19, 0.92], feelers: [17, 1], headphones: [46, 1.05], halo: [-3, 1], face: [46, 1] },
  // flower: smaller central petal at the top
  {
    hat: [27, 0.74],
    pin: [66, 26, 0.82],
    feelers: [26, 0.82],
    headphones: [49, 0.96],
    halo: [-2, 0.88],
    face: [50, 0.89, 0.88],
  },
  // point: seat the hat down over the tip; the face is narrower and lower
  {
    hat: [28, 0.74],
    pin: [63, 23, 0.79],
    feelers: [25, 0.65],
    headphones: [51, 0.86],
    halo: [-12, 0.8],
    face: [52, 0.78, 0.82],
  },
  // spikes
  {
    hat: [23, 0.86],
    pin: [76, 23, 0.88],
    feelers: [23, 0.92],
    headphones: [48, 1.05],
    halo: [-9, 0.92],
    face: [48, 0.98],
  },
  // squid
  { hat: [22, 1], pin: [72, 24, 0.93], feelers: [21, 1], headphones: [46, 1], halo: [-5, 1], face: [47, 1] },
  // rabbit: the forehead is low, the ears are tall
  {
    hat: [35, 0.63],
    pin: [73, 16, 0.8],
    feelers: [34, 0.68],
    headphones: [52, 0.9],
    halo: [-12, 0.94],
    face: [54, 0.9, 0.8],
  },
  // frog: the hat rests between the eyebrows
  {
    hat: [29, 0.75],
    pin: [74, 24, 0.82],
    feelers: [27, 0.88],
    headphones: [50, 1.03],
    halo: [-8, 1],
    face: [50, 1, 0.9],
  },
  // mushroom: wide cap above a smaller face on the stalk
  {
    hat: [21, 0.95],
    pin: [74, 29, 0.84],
    feelers: [21, 0.9],
    headphones: [43, 1.03],
    halo: [-7, 0.93],
    face: [66, 0.72, 0.68],
  },
  // bat: hats do not cover the ears; the wings are wider than the face
  {
    hat: [28, 0.67],
    pin: [72, 22, 0.83],
    feelers: [27, 0.86],
    headphones: [48, 1.05],
    halo: [-9, 0.95],
    face: [50, 0.83, 0.91],
  },
  // axolotl: leave the gills visible
  {
    hat: [22, 0.84],
    pin: [71, 23, 0.86],
    feelers: [22, 0.85],
    headphones: [49, 1.02],
    halo: [-6, 0.9],
    face: [48, 0.9, 0.94],
  },
];

function attach(x: number, y: number, originX: number, originY: number, sx: number, sy = sx) {
  return `translate(${x} ${y}) scale(${sx} ${sy}) translate(${-originX} ${-originY})`;
}

// Hat seats refer to the lower edge of each original accessory drawing.
const HAT_SEATS: Readonly<Record<number, number>> = { 1: 16, 2: 17, 5: 18, 6: 25, 10: 16, 11: 17 };

export function accessoryTransform(body: number, extra: number): string | undefined {
  const fit = BODY_FITS[body]!;
  const seat = HAT_SEATS[extra];
  if (seat !== undefined) {
    const [y, width] = fit.hat;
    // The party hat is already slender, unlike the wide brims.
    return attach(50, y, 50, seat, extra === 1 ? Math.max(0.85, width) : width, 0.84);
  }
  switch (extra) {
    case 3: // bow
    case 4: {
      // flower
      const [x, y, scale] = fit.pin;
      return attach(x, y, extra === 3 ? 70 : 74, 14, scale);
    }
    case 7: {
      // headphones
      const [y, width] = fit.headphones;
      // Preserve the band height as the cups move down, especially on the cone.
      const height = 1 + (y - 46) / 40;
      return attach(50, y, 50, 46, width, height);
    }
    case 8: {
      // feelers
      const [y, width] = fit.feelers;
      return attach(50, y, 50, 14, width, 0.9);
    }
    case 9: {
      // halo
      const [y, width] = fit.halo;
      return attach(50, y, 50, -8, width, 0.85);
    }
    default:
      return undefined;
  }
}

export function faceTransform(body: number): string {
  const [y, width, height = 0.94] = BODY_FITS[body]!.face;
  return attach(50, y, 50, 46, width, height);
}
