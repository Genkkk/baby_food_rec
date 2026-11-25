import type { StageId, StageInfo } from "./types";

/**
 * Feeding stages, aligned with common US/UK weaning guidance
 * (AAP ~6-month start, NHS Start4Life three-stage weaning).
 */
export const STAGES: readonly StageInfo[] = [
  {
    id: 1,
    name: "First Tastes",
    minAgeMonths: 6,
    maxAgeMonths: 8,
    textures: ["puree", "mash"],
    blurb:
      "Thin, smooth purées and gentle mashes. Iron-rich first foods matter most now — offer them daily.",
  },
  {
    id: 2,
    name: "Exploring Textures",
    minAgeMonths: 9,
    maxAgeMonths: 11,
    textures: ["mash", "soft_pieces", "finger_food"],
    blurb:
      "Soft mashes, tiny pieces and first finger foods. Priority: introduce the Big 9 allergens early and keep serving them often.",
  },
  {
    id: 3,
    name: "Self-Feeding",
    minAgeMonths: 12,
    maxAgeMonths: 17,
    textures: ["soft_pieces", "chunks", "finger_food"],
    blurb:
      "Chunky family-style meals, utensil practice and whole-milk yogurt or cheese in cooking. Honey is OK from 12 months.",
  },
  {
    id: 4,
    name: "Toddler Table",
    minAgeMonths: 18,
    // Runs to 36 months (TT-20): the table keeps being set until the family closes the profile.
    maxAgeMonths: 36,
    textures: ["chunks", "finger_food"],
    blurb:
      "Basically the family menu, sized and shaped for little hands. Keep added sugar low and variety high.",
  },
] as const;

export function stageForAge(ageMonths: number): StageInfo | null {
  return STAGES.find((s) => ageMonths >= s.minAgeMonths && ageMonths <= s.maxAgeMonths) ?? null;
}

export function stageById(id: StageId): StageInfo {
  const s = STAGES.find((x) => x.id === id);
  if (!s) throw new Error(`unknown stage ${id}`);
  return s;
}

/** Completed months between two ISO dates (UTC-safe for date-only strings). */
export function ageInMonths(birthDate: string, today = new Date()): number {
  const b = new Date(birthDate + "T00:00:00Z");
  const t = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
  );
  let months =
    (t.getUTCFullYear() - b.getUTCFullYear()) * 12 +
    (t.getUTCMonth() - b.getUTCMonth());
  if (t.getUTCDate() < b.getUTCDate()) months -= 1;
  return Math.max(months, 0);
}

export function isoDate(d: Date = new Date()): string {
  return d.toISOString().slice(0, 10);
}
