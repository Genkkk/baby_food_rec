import { useId } from "react";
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
// loved = pink (love it) · some = butter (mellow) · none = sky (a gentle "not today").
// Never angry: the parent is logging a refusal, the face stays endearing.

type FaceTone = { base: string; deep: string };
const TONES: Record<LogAmount, FaceTone> = {
  loved: { base: "#FF8FA8", deep: "#D6456A" },
  some: { base: "#FFC93C", deep: "#E09A0B" },
  none: { base: "#8FCCFF", deep: "#2A7CC7" },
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

/** Half-lidded eyes looking away — the soft "meh, not today" gaze. */
function MehEyes({ uid, base }: { uid: string; base: string }) {
  const lidY = 39;
  return (
    <g>
      {[37, 59].map((cx) => (
        <g key={cx}>
          <clipPath id={uid + "-eye" + cx}>
            <ellipse cx={cx} cy={43} rx={7.5} ry={9} />
          </clipPath>
          <ellipse cx={cx} cy={43} rx={7.5} ry={9} fill={WHITE} stroke={INK} strokeWidth={1.6} />
          <g clipPath={"url(#" + uid + "-eye" + cx + ")"}>
            <circle cx={cx - 2.8} cy={46} r={3.6} fill={INK} />
            <circle cx={cx - 4.2} cy={44.6} r={1.1} fill={WHITE} />
            <rect x={cx - 8.5} y={32} width={17} height={lidY - 32} fill={base} />
          </g>
          <path d={"M " + (cx - 6.6) + " " + lidY + " L " + (cx + 6.6) + " " + lidY} fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
        </g>
      ))}
    </g>
  );
}

export function LogFace({ amount, size = 28, className = "" }: { amount: LogAmount; size?: number; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const t = TONES[amount];
  return (
    <Svg size={size} className={className} label={amount === "loved" ? "Loved it" : amount === "some" ? "Tried some" : "Not today"}>
      <defs>
        <clipPath id={uid + "-face"}>
          <circle cx={48} cy={50} r={33} />
        </clipPath>
      </defs>
      <circle cx={48} cy={50} r={33} fill={t.base} stroke={t.deep} strokeWidth={3} />
      <g clipPath={"url(#" + uid + "-face)"}>
        <ellipse cx={48} cy={72} rx={40} ry={22} fill={t.deep} opacity={0.22} />
      </g>
      <ellipse cx={34} cy={30} rx={9} ry={4.5} fill={WHITE} opacity={0.5} transform="rotate(-35 34 30)" />

      {amount === "loved" && (
        <>
          {/* happy closed eyes ^^ + a big open smile with a tongue */}
          <path d="M 30 46 Q 37 37 44 46" fill="none" stroke={INK} strokeWidth={3.2} strokeLinecap="round" />
          <path d="M 52 46 Q 59 37 66 46" fill="none" stroke={INK} strokeWidth={3.2} strokeLinecap="round" />
          <path d="M 35 55 Q 48 73 61 55 Z" fill={INK} />
          <path d="M 42 63 Q 48 69 54 63 Z" fill="#FF6B86" />
          {/* tiny hearts */}
          <path d="M 16 22 c -2 -3 -6 -1 -5 2 c 0 2 3 4 5 6 c 2 -2 5 -4 5 -6 c 1 -3 -3 -5 -5 -2 Z" fill="#FF5C78" />
          <path d="M 79 18 c -1.6 -2.4 -4.8 -0.8 -4 1.6 c 0 1.6 2.4 3.2 4 4.8 c 1.6 -1.6 4 -3.2 4 -4.8 c 0.8 -2.4 -2.4 -4 -4 -1.6 Z" fill="#FF5C78" />
        </>
      )}
      {amount === "some" && (
        <>
          <Eyes />
          <path d="M 41 60 Q 48 66 55 60" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
        </>
      )}
      {amount === "none" && (
        <>
          <MehEyes uid={uid} base={t.base} />
          {/* a little cat-mouth pout */}
          <path d="M 42 62 Q 45 65.5 48 62 Q 51 65.5 54 62" fill="none" stroke={INK} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}

      <ellipse cx={22} cy={55} rx={5} ry={3} fill="#FF9E8A" opacity={0.9} />
      <ellipse cx={74} cy={55} rx={5} ry={3} fill="#FF9E8A" opacity={0.9} />
    </Svg>
  );
}
