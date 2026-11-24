import { ALLERGEN_LABELS, type AllergenGroup, type ExposureStatus } from "@/lib/domain/types";
import { FoodArt } from "@/components/food-art/food-art";

/**
 * Allergen sticker — one of the Big 9 as a round sticker showing the group's
 * signature food, with a status badge: untried (dashed ring), observing
 * (butter ring + countdown), cleared (mint check), reacted (berry cross),
 * avoided (grey, slash).
 */

export type StickerStatus = "untried" | ExposureStatus | "avoided";

const RING: Record<StickerStatus, string> = {
  untried: "border-dashed border-line-strong bg-paper",
  observing: "border-butter bg-butter-soft",
  cleared: "border-mint bg-mint-soft",
  reacted: "border-berry bg-berry-soft",
  avoided: "border-line-strong bg-cream-deep",
};

const BADGE: Record<StickerStatus, { cls: string; label: string }> = {
  untried: { cls: "hidden", label: "" },
  observing: { cls: "bg-butter text-cocoa", label: "clock" },
  cleared: { cls: "bg-mint text-white", label: "cleared" },
  reacted: { cls: "bg-berry text-white", label: "reaction" },
  avoided: { cls: "bg-cocoa-faint text-white", label: "avoid" },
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

/** The food that best pictures each allergen group. */
const SIGNATURE: Record<AllergenGroup, string> = {
  milk: "milk-cows",
  egg: "egg",
  peanut: "peanut-butter",
  tree_nut: "almond-butter",
  wheat: "bread-whole-wheat",
  soy: "tofu",
  sesame: "tahini",
  fish: "cod",
  shellfish: "shrimp",
};

export function AllergenSticker({
  group,
  status,
  daysLeft,
  size = 64,
  showLabel = true,
}: {
  group: AllergenGroup;
  status: StickerStatus;
  daysLeft?: number;
  size?: number;
  showLabel?: boolean;
}) {
  const label = ALLERGEN_LABELS[group];
  const badge = BADGE[status];
  const statusText =
    status === "observing"
      ? daysLeft !== undefined
        ? (daysLeft <= 0 ? "watch window over" : daysLeft + (daysLeft === 1 ? " day left" : " days left"))
        : "watching"
      : status === "cleared"
        ? "cleared"
        : status === "reacted"
          ? "reaction logged"
          : status === "avoided"
            ? "on your avoid list"
            : "not tried yet";
  const badgeSize = Math.round(size * 0.38);

  return (
    <div className="flex w-[76px] shrink-0 flex-col items-center gap-1">
      <div
        role="img"
        aria-label={label + ": " + statusText}
        title={label + " — " + statusText}
        style={{ width: size, height: size, transform: "rotate(-2deg)" }}
        className={
          "relative flex items-center justify-center rounded-full border-[3px] shadow-sticker transition-transform duration-150 ease-spring hover:rotate-0 hover:scale-105 " +
          RING[status]
        }
      >
        {status === "avoided" ? (
          <span className="absolute inset-0 flex items-center justify-center" aria-hidden>
            <span className="h-[3px] w-[86%] rotate-45 rounded-full bg-cocoa-faint" />
          </span>
        ) : null}
        <FoodArt id={SIGNATURE[group]} size={Math.round(size * 0.68)} className={status === "avoided" ? "opacity-50 grayscale" : ""} />
        {status !== "untried" ? (
          <span
            aria-hidden
            style={{ width: badgeSize, height: badgeSize, right: -2, bottom: -2 }}
            className={
              "absolute flex items-center justify-center rounded-full border-2 border-white font-display text-[11px] font-extrabold leading-none " +
              badge.cls
            }
          >
            {status === "observing" ? (
              (daysLeft ?? 0) <= 0 ? (
                "!"
              ) : (
                <span className="nums">{daysLeft}d</span>
              )
            ) : status === "cleared" ? (
              <svg viewBox="0 0 16 16" style={{ width: badgeSize * 0.6 }} fill="none" stroke="currentColor" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round">
                <path d="M3.5 8.5 L6.5 11.5 L12.5 4.5" />
              </svg>
            ) : status === "reacted" ? (
              <svg viewBox="0 0 16 16" style={{ width: badgeSize * 0.6 }} fill="none" stroke="currentColor" strokeWidth={2.8} strokeLinecap="round">
                <path d="M4 4 L12 12 M12 4 L4 12" />
              </svg>
            ) : (
              <svg viewBox="0 0 16 16" style={{ width: badgeSize * 0.6 }} fill="none" stroke="currentColor" strokeWidth={2.8} strokeLinecap="round">
                <path d="M4 12 L12 4" />
              </svg>
            )}
          </span>
        ) : null}
      </div>
      {showLabel ? (
        <span className="text-center text-[11px] font-bold leading-tight text-cocoa-soft">
          {SHORT[group]}
          {status === "observing" && daysLeft !== undefined && daysLeft > 0 ? (
            <span className="nums block text-[10px] text-butter-deep">{daysLeft}d</span>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}
