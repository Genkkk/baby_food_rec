import type { ReactNode } from "react";

/**
 * Plate — the v4 signature element ("the table is the interface").
 * A round dish seen from above: a rim ring, a slightly recessed well and a
 * soft cast shadow, with the food art centred inside. Wraps MealArt/FoodArt.
 *
 * tone tints the rim (the meal's placemat colour); `empty` draws a dashed
 * well for an unplanned/unlogged slot.
 */

export type PlateTone = "paper" | "peach" | "butter" | "mint" | "plum" | "lilac" | "sky" | "berry";

const RIM: Record<PlateTone, string> = {
  paper: "#FFFBF5",
  peach: "#FFF4EC",
  butter: "#FFF8E6",
  mint: "#F3FAF5",
  plum: "#F6F1FA",
  lilac: "#F7F3FF",
  sky: "#F2F8FC",
  berry: "#FFF3F5",
};

const WELL: Record<PlateTone, string> = {
  paper: "#F3EADF",
  peach: "#FBE3D5",
  butter: "#FAEBC9",
  mint: "#E0F0E5",
  plum: "#E8E0F1",
  lilac: "#ECE5FA",
  sky: "#E1EFF8",
  berry: "#FBE0E5",
};

export interface PlateProps {
  size?: number;
  tone?: PlateTone;
  empty?: boolean;
  className?: string;
  /** Art is rendered at ~78% of the plate. */
  children?: ReactNode;
}

export function Plate({ size = 96, tone = "paper", empty = false, className = "", children }: PlateProps) {
  const rim = Math.max(4, Math.round(size * 0.075));
  return (
    <span
      className={"relative inline-flex shrink-0 items-center justify-center rounded-full " + className}
      style={{
        width: size,
        height: size,
        background: RIM[tone],
        boxShadow: empty ? "none" : "var(--shadow-plate)",
        outline: empty ? "1.5px dashed rgba(42,29,23,0.22)" : undefined,
        outlineOffset: empty ? -1 : undefined,
      }}
    >
      <span
        aria-hidden
        className="absolute rounded-full"
        style={{
          inset: rim,
          background: empty ? "transparent" : WELL[tone],
          boxShadow: empty ? "none" : "inset 0 2px 5px rgba(42,29,23,0.12), inset 0 -1px 0 rgba(255,255,255,0.8)",
        }}
      />
      <span className="relative flex items-center justify-center" style={{ width: size * 0.78, height: size * 0.78 }}>
        {children}
      </span>
    </span>
  );
}
