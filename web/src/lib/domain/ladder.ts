import { TEXTURE_STEP_TEXTURES } from "./agent";
import { ageInMonths } from "./stages";
import type { BabyProfile, Texture } from "./types";

/**
 * The 9-month texture ladder (TT-22). Lumps are a skill, not a preference:
 * two weeks, three rungs, one at a time. The planner only ever *prefers* the
 * rung's texture at lunch and dinner (agent.ts) — nothing is ever blocked.
 */

export interface LadderRung {
  step: 1 | 2 | 3;
  title: string;
  blurb: string;
  textures: readonly Texture[];
  /** Roughly how long to sit on this rung before moving on. */
  days: number;
}

export const LADDER: readonly LadderRung[] = [
  {
    step: 1,
    title: "Soft mash",
    blurb: "Mashed with a fork, not blended — tiny soft lumps in a smooth base.",
    textures: TEXTURE_STEP_TEXTURES[1],
    days: 3,
  },
  {
    step: 2,
    title: "Tiny soft pieces",
    blurb: "Pea-sized pieces that squish between your fingers, served in something soft.",
    textures: TEXTURE_STEP_TEXTURES[2],
    days: 4,
  },
  {
    step: 3,
    title: "Finger food",
    blurb: "Strips and chunks baby can grab — soft enough to squish, big enough to hold.",
    textures: TEXTURE_STEP_TEXTURES[3],
    days: 7,
  },
];

export function rungFor(step: 1 | 2 | 3): LadderRung {
  return LADDER.find((r) => r.step === step) ?? LADDER[0];
}

/** The rung after the current one, or null on the top rung. */
export function nextRung(step?: 1 | 2 | 3): LadderRung | null {
  if (step === undefined) return LADDER[0];
  return LADDER.find((r) => r.step === step + 1) ?? null;
}

/** Months at which the ladder is worth showing: the texture stage, 9–11. */
export const LADDER_MIN_AGE_MONTHS = 9;
export const LADDER_MAX_AGE_MONTHS = 11;

/** Pip shows the ladder in the 9–11-month window until the parent picks a rung. */
export function ladderDue(profile: BabyProfile, today: Date = new Date()): boolean {
  const months = ageInMonths(profile.birthDate, today);
  return profile.textureStep === undefined && months >= LADDER_MIN_AGE_MONTHS && months <= LADDER_MAX_AGE_MONTHS;
}

/**
 * Gagging vs. choking — plain, literal, sourced (brief `8). Rendered verbatim
 * next to the NHS and AAP badges; never cute.
 */
export const GAGGING_VS_CHOKING =
  "Gagging is loud and normal — it is how babies learn to move lumps around. Choking is silent: no cough, no noise, struggling to breathe. If that happens, call 911 and start choking first aid straight away.";
