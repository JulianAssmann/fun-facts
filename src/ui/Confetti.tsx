import type { CSSProperties } from "react";
import { COLOURS } from "../creature/shapes";

const PIECES = 40;
/** Evenly scattered numbers between 0 and 1 that stay the same between updates. */
const scatter = (i: number, factor: number) => (i * factor) % 1;

export const Confetti = () => (
  <div id="confetti" aria-hidden="true">
    {Array.from({ length: PIECES }, (_, i) => {
      const style: CSSProperties = {
        left: `${100 * scatter(i, 0.618)}%`,
        background: COLOURS[i % COLOURS.length],
        animationDelay: `${0.6 * scatter(i, 0.377)}s`,
        animationDuration: `${1.8 + 1.4 * scatter(i, 0.733)}s`,
      };
      return <i key={i} style={style} />;
    })}
  </div>
);
