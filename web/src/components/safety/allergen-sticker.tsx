import { ALLERGEN_LABELS, type AllergenGroup, type ExposureStatus } from "@/lib/domain/types";

/**
 * Allergen sticker — one of the Big 9 as a round sticker with a face-like
 * state. States: untried (dashed) · observing (butter, countdown) · cleared
 * (mint, check) · reacted (berry, cross) · avoided (grey).
 */

const TONE: Record<"untried" | "observing" | "cleared" | "reacted" | "avoided", { bg: string; fg: string; border: string }> = {
  untried: { bg: "bg-paper", fg: "text-cocoa-faint", border: "border-dashed border-line-strong" },
  observing: { bg: "bg-butter-soft", fg: "text-butter-deep", border: "border-butter" },
  cleared: { bg: "bg-mint-soft", fg: "text-mint-deep", border: "border-mint" },
  reacted: { bg: "bg-berry-soft", fg: "text-berry-deep", border: "border-berry" },
  avoided: { bg: "bg-cream-deep", fg: "text-cocoa-faint", border: "border-line-strong" },
};

const SHORT: Record<AllergenGroup, string> = {
  milk: "Milk",
  egg: "Egg",
  peanut: "Peanut",
  tree_nut: "Nut",
  wheat: "Wheat",
  soy: "Soy",
  sesame: "Sesame",
  fish: "Fish",
  shellfish: "Shell",
};

export function AllergenSticker({
  group,
  status,
  daysLeft,
  size = 64,
  showLabel = true,
}: {
  group: AllergenGroup;
  status: "untried" | ExposureStatus | "avoided";
  daysLeft?: number;
  size?: number;
  showLabel?: boolean;
}) {
  const tone = TONE[status];
  const label = ALLERGEN_LABELS[group];
  return (
    <div className="flex w-[72px] shrink-0 flex-col items-center gap-1">
      <div
        role="img"
        aria-label={`${label}: ${status}`}
        title={`${label} — ${status}`}
        style={{ width: size, height: size, transform: "rotate(-2deg)" }}
        className={"flex items-center justify-center rounded-full border-[2.5px] bg-white shadow-sticker " + tone.border}
      >
        <span className={"font-display text-[13px] font-extrabold leading-none " + tone.fg}>
          {status === "cleared" ? "✓" : status === "reacted" ? "✕" : SHORT[group]}
        </span>
        {status === "observing" && daysLeft !== undefined ? (
          <span className="nums ml-1 font-display text-[11px] font-extrabold text-butter-deep">{daysLeft}d</span>
        ) : null}
      </div>
      {showLabel ? <span className="text-center text-[11px] font-bold leading-tight text-cocoa-soft">{SHORT[group]}</span> : null}
    </div>
  );
}
