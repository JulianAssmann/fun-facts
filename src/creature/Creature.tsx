import { useId } from "react";
import { accessoryTransform, faceTransform } from "./fit";
import { unpack, colourOf, isPale } from "./look";
import { BODIES, BODY_DETAILS, ClosedEyes, EXTRAS, EYES, INK, MOUTHS, PATTERNS, SmallMouth } from "./shapes";

import { ReactionMouth } from "./shapes";

interface Props {
  look: number;
  asleep?: boolean;
  /** A white edge, for use on a background of the same colour. */
  outlined?: boolean;
  /** Holds up a sign with a tick. */
  ready?: boolean;
  /** Mood changes only after the actual result for this entry is known. */
  reaction?: "happy" | "sad";
}

export function Creature({ look, asleep = false, outlined = false, ready = false, reaction }: Props) {
  const clip = useId();
  const [body, , eyes, mouth, extra, pattern] = unpack(look);
  const colour = colourOf(look);

  return (
    <span className="creature" data-reaction={asleep ? undefined : reaction}>
      <svg viewBox="0 0 100 100" aria-hidden="true" data-gaze={!asleep && !reaction ? "" : undefined}>
        <path d={BODIES[body]} fill={colour} stroke="#fffdf7" strokeWidth={outlined ? 5 : 0} />
        {BODY_DETAILS[body]?.()}
        {pattern > 0 && (
          <>
            <clipPath id={clip}>
              <path d={BODIES[body]} />
            </clipPath>
            <g clipPath={`url(#${clip})`} fill="#fff" opacity={isPale(look) ? 0.6 : 0.24}>
              {PATTERNS[pattern]?.()}
            </g>
          </>
        )}
        <g transform={faceTransform(body)}>
          {asleep ? <ClosedEyes /> : EYES[eyes]?.(colour)}
          <g className="creatureMouth">{asleep ? <SmallMouth /> : MOUTHS[mouth]?.()}</g>
          {!asleep && reaction && (
            <g className="creatureReaction">
              <ReactionMouth reaction={reaction} />
            </g>
          )}
        </g>
        {extra > 0 && <g transform={accessoryTransform(body, extra)}>{EXTRAS[extra]?.()}</g>}
        {ready && (
          <g fill="none" stroke={INK} strokeLinecap="round" strokeLinejoin="round">
            <path d="M91 92V48" strokeWidth={5} />
            <circle cx={91} cy={38} r={17} fill="#00786c" strokeWidth={3} />
            <path d="M83 38l6 6 10-12" stroke="#fff" strokeWidth={4.5} />
          </g>
        )}
      </svg>
    </span>
  );
}
