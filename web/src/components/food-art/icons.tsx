import type { LogAmount, MealSlot } from "@/lib/domain/types";

/**
 * Small UI icon art: the four meal-slot icons and the three log faces —
 * the most-seen glyphs in the product. Bold, saturated, tone-on-tone
 * outlines (a darker shade of each fill), two-tone shading, big readable
 * shapes that survive at 24px. Self-contained on purpose.
 */

const INK = "#4A2F1B";
const WHITE = "#FFFFFF";

function Svg({ size, className, children, label }: { size: number; className?: string; children: React.ReactNode; label?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      focusable="false"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      {children}
    </svg>
  );
}

// ---------------- meal slot icons ----------------

export function MealSlotIcon({ slot, size = 20, className = "" }: { slot: MealSlot; size?: number; className?: string }) {
  if (slot === "breakfast")
    return (
      <Svg size={size} className={className}>
        <g stroke="#E09A0B" strokeWidth={4}>
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <path key={a} d="M 48 20 L 48 11" transform={"rotate(" + a + " 48 48)"} />
          ))}
        </g>
        <circle cx={48} cy={48} r={18} fill="#FFC93C" stroke="#E09A0B" strokeWidth={3} />
        <ellipse cx={42} cy={42} rx={5} ry={3} fill={WHITE} opacity={0.55} transform="rotate(-35 42 42)" />
      </Svg>
    );
  if (slot === "lunch")
    return (
      <Svg size={size} className={className}>
        <path d="M 44 30 c -5 5 5 9 0 14 c -2 3 0 6 2 8" fill="none" stroke="#C9B6A8" strokeWidth={3.4} />
        <path d="M 58 26 c -5 5 5 9 0 14 c -2 3 0 6 2 8" fill="none" stroke="#C9B6A8" strokeWidth={3.4} />
        <path d="M 12 52 A 36 26 0 0 0 84 52 Z" fill="#FF7A45" stroke="#D4531C" strokeWidth={3} />
        <path d="M 8 52 L 88 52" stroke="#D4531C" strokeWidth={4} />
        <path d="M 18 62 A 30 16 0 0 0 78 62" fill="none" stroke="#D4531C" strokeWidth={3} opacity={0.45} />
      </Svg>
    );
  if (slot === "snack")
    return (
      <Svg size={size} className={className}>
        <path d="M 48 28 C 30 14, 8 26, 12 50 C 15 70, 32 84, 48 78 C 64 84, 81 70, 84 50 C 88 26, 66 14, 48 28 Z" fill="#4ED29A" stroke="#1E9C6A" strokeWidth={3} />
        <path d="M 48 28 L 48 78" stroke="#1E9C6A" strokeWidth={2.4} opacity={0.5} />
        <path d="M 48 28 C 48 20, 50 14, 54 10" fill="none" stroke="#8B5A2B" strokeWidth={3.4} />
        <path d="M 54 12 C 60 4, 72 6, 74 12 C 68 18, 58 18, 54 12 Z" fill="#4ED29A" stroke="#1E9C6A" strokeWidth={2.6} />
        <ellipse cx={30} cy={42} rx={7} ry={4} fill={WHITE} opacity={0.5} transform="rotate(-35 30 42)" />
      </Svg>
    );
  return (
    <Svg size={size} className={className}>
      <path d="M 62 14 A 34 34 0 1 0 62 82 A 40 40 0 0 1 62 14 Z" fill="#A895FF" stroke="#6B4FE0" strokeWidth={3} />
      <path d="M 24 30 l 2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5 Z" fill="#FFC93C" stroke="#E09A0B" strokeWidth={2.4} />
      <path d="M 38 60 l 1.5 3.6 3.6 1.5 -3.6 1.5 -1.5 3.6 -1.5 -3.6 -3.6 -1.5 3.6 -1.5 Z" fill="#FFC93C" stroke="#E09A0B" strokeWidth={2} />
    </Svg>
  );
}

// ---------------- log faces ----------------

type FaceTone = { base: string; deep: string };
const TONES: Record<LogAmount, FaceTone> = {
  loved: { base: "#4ED29A", deep: "#1E9C6A" },
  some: { base: "#FFC93C", deep: "#E09A0B" },
  none: { base: "#6FC3FF", deep: "#2A7CC7" },
};

function Eyes({ look = 0, r = 4.2 }: { look?: number; r?: number }) {
  return (
    <g>
      <ellipse cx={37} cy={43} rx={7.5} ry={9} fill={WHITE} stroke={INK} strokeWidth={1.6} />
      <ellipse cx={59} cy={43} rx={7.5} ry={9} fill={WHITE} stroke={INK} strokeWidth={1.6} />
      <circle cx={37 + look} cy={45} r={r} fill={INK} />
      <circle cx={59 + look} cy={45} r={r} fill={INK} />
      <circle cx={35.5 + look} cy={43} r={1.4} fill={WHITE} />
      <circle cx={57.5 + look} cy={43} r={1.4} fill={WHITE} />
    </g>
  );
}

export function LogFace({ amount, size = 28, className = "" }: { amount: LogAmount; size?: number; className?: string }) {
  const t = TONES[amount];
  return (
    <Svg size={size} className={className} label={amount === "loved" ? "Loved it" : amount === "some" ? "Tried some" : "Not today"}>
      <circle cx={48} cy={50} r={33} fill={t.base} stroke={t.deep} strokeWidth={3} />
      <path d="M 18 62 A 33 33 0 0 0 78 62 A 36 20 0 0 1 18 62 Z" fill={t.deep} opacity={0.25} />
      <ellipse cx={34} cy={30} rx={9} ry={4.5} fill={WHITE} opacity={0.45} transform="rotate(-35 34 30)" />

      {amount === "loved" && (
        <>
          <Eyes r={4.6} />
          <path d="M 35 57 Q 48 73 61 57 Z" fill={INK} />
          <path d="M 42 64 Q 48 69 54 64 Z" fill="#FF7A8A" />
        </>
      )}
      {amount === "some" && (
        <>
          <Eyes look={2.4} />
          <path d="M 41 60 Q 48 65 55 60" fill="none" stroke={INK} strokeWidth={3} />
        </>
      )}
      {amount === "none" && (
        <>
          <Eyes look={-2.6} r={3.6} />
          <path d="M 29 33 L 43 37 M 53 37 L 67 33" fill="none" stroke={INK} strokeWidth={2.8} />
          <path d="M 41 63 L 55 63" fill="none" stroke={INK} strokeWidth={3} />
        </>
      )}

      <ellipse cx={23} cy={54} rx={5} ry={3} fill="#FF9E8A" opacity={0.85} />
      <ellipse cx={73} cy={54} rx={5} ry={3} fill="#FF9E8A" opacity={0.85} />
    </Svg>
  );
}
