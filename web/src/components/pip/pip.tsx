import { useId } from "react";
import type { PipMood } from "@/lib/domain/types";

/**
 * Pip — the TinyTable mascot, drawn Duolingo-grade: one bold round body that
 * fills the frame, big white eyes with glinting pupils, a tone-on-tone amber
 * outline (never black), a lighter belly, a shaded crescent and a highlight,
 * and tiny orange feet. The line lives in the face: every mood swaps eyes,
 * brows and beak, and the idle blink/look/breathe animations keep Pip alive.
 *
 * Self-contained on purpose (no primitives import) so the mascot and the
 * food gallery can evolve independently.
 */

export interface PipProps {
  mood?: PipMood;
  size?: number;
  className?: string;
  /** Adds a gentle bob (tab button, hero). Blink/look/breathe are always on. */
  animated?: boolean;
  title?: string;
}

// Illustration palette (saturated; the UI stays soft).
const BODY = "#FFC93C";
const BODY_DEEP = "#E09A0B";
const BODY_SHADE = "#F0A81E";
const BELLY = "#FFF0B3";
const WING = "#F5B82E";
const BEAK = "#FF8A3D";
const BEAK_DEEP = "#D4531C";
const INK = "#4A2F1B";
const BLUSH = "#FF9E8A";
const WHITE = "#FFFFFF";

const EYE = { lx: 37, rx: 59, cy: 44, rxW: 8.5, ryW: 10 };

function EyeWhite({ cx, id }: { cx: number; id: string }) {
  return (
    <>
      <ellipse cx={cx} cy={EYE.cy} rx={EYE.rxW} ry={EYE.ryW} fill={WHITE} stroke={BODY_DEEP} strokeWidth={1.8} />
      {/* blink lid — scales from the top edge (CSS .pip-lid) */}
      <g clipPath={`url(#${id}-eye-${cx})`}>
        <ellipse className="pip-lid" cx={cx} cy={EYE.cy} rx={EYE.rxW + 1} ry={EYE.ryW + 1} fill={BODY} />
      </g>
    </>
  );
}

function Pupils({ dx = 1.5, dy = 1, r = 4.8 }: { dx?: number; dy?: number; r?: number }) {
  const l = { cx: EYE.lx + dx, cy: EYE.cy + dy };
  const p = { cx: EYE.rx + dx, cy: EYE.cy + dy };
  return (
    <g className="pip-pupils">
      <circle cx={l.cx} cy={l.cy} r={r} fill={INK} />
      <circle cx={p.cx} cy={p.cy} r={r} fill={INK} />
      <circle cx={l.cx - 1.6} cy={l.cy - 1.8} r={1.7} fill={WHITE} />
      <circle cx={p.cx - 1.6} cy={p.cy - 1.8} r={1.7} fill={WHITE} />
    </g>
  );
}

function HappyEyes() {
  return (
    <g fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round">
      <path d="M 30 46 Q 37 38 44 46" />
      <path d="M 52 46 Q 59 38 66 46" />
    </g>
  );
}

function SleepyEyes() {
  return (
    <g fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round">
      <path d="M 30 45 Q 37 51 44 45" />
      <path d="M 52 45 Q 59 51 66 45" />
    </g>
  );
}

function Sparkle({ cx, cy, s = 6 }: { cx: number; cy: number; s?: number }) {
  const k = s * 0.22;
  const d = `M ${cx} ${cy - s} Q ${cx + k} ${cy - k} ${cx + s} ${cy} Q ${cx + k} ${cy + k} ${cx} ${cy + s} Q ${cx - k} ${cy + k} ${cx - s} ${cy} Q ${cx - k} ${cy - k} ${cx} ${cy - s} Z`;
  return <path d={d} fill={BODY} stroke={BODY_DEEP} strokeWidth={1.6} strokeLinejoin="round" />;
}

export function Pip({ mood = "happy", size = 64, className = "", animated = false, title }: PipProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const eyeClip = (cx: number) => (
    <clipPath id={`${uid}-eye-${cx}`}>
      <ellipse cx={cx} cy={EYE.cy} rx={EYE.rxW} ry={EYE.ryW} />
    </clipPath>
  );
  const hop = mood === "excited" || mood === "wave" ? " pip-hop" : "";

  return (
    <span className={"inline-block " + (animated ? "animate-pip-bob " : "") + className}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 96 96"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={"pip " + hop}
        focusable="false"
        {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}
      >
        {title ? <title>{title}</title> : null}
        <defs>
          <clipPath id={`${uid}-body`}>
            <ellipse cx={48} cy={50} rx={33} ry={32} />
          </clipPath>
          {eyeClip(EYE.lx)}
          {eyeClip(EYE.rx)}
        </defs>

        {/* feet */}
        <ellipse cx={37} cy={85} rx={6} ry={3.5} fill={BEAK} stroke={BEAK_DEEP} strokeWidth={2.4} />
        <ellipse cx={59} cy={85} rx={6} ry={3.5} fill={BEAK} stroke={BEAK_DEEP} strokeWidth={2.4} />

        <g className="pip-breathe">
          {/* raised waving wing sits behind the body */}
          {mood === "wave" && (
            <g>
              <path d="M 68 48 C 78 38, 86 28, 91 22 C 94 30, 90 42, 80 52 Z" fill={WING} stroke={BODY_DEEP} strokeWidth={2.6} />
              <path d="M 84 14 L 89 9 M 91 19 L 96 16" stroke={BODY_DEEP} strokeWidth={2.4} />
            </g>
          )}

          {/* tuft */}
          <g fill="none" stroke={BODY_DEEP} strokeWidth={3}>
            <path d="M 48 20 C 46 13, 44 10, 41 8" />
            <path d="M 48 20 C 48 12, 48 8, 49 5" />
            <path d="M 48 20 C 51 13, 54 10, 57 8" />
          </g>

          {/* body: shaded base + lighter top leaves a crescent at the bottom */}
          <ellipse cx={48} cy={50} rx={33} ry={32} fill={BODY_SHADE} stroke={BODY_DEEP} strokeWidth={3} />
          <g clipPath={`url(#${uid}-body)`}>
            <ellipse cx={48} cy={47} rx={31} ry={29} fill={BODY} />
            <ellipse cx={48} cy={61} rx={22} ry={16} fill={BELLY} />
          </g>

          {/* wings */}
          <path d="M 18 50 C 8 58, 10 70, 20 72 C 27 73, 28 62, 25 54 Z" fill={WING} stroke={BODY_DEEP} strokeWidth={2.6} />
          {mood !== "wave" && (
            <path d="M 78 50 C 88 58, 86 70, 76 72 C 69 73, 68 62, 71 54 Z" fill={WING} stroke={BODY_DEEP} strokeWidth={2.6} />
          )}

          {/* highlight */}
          <ellipse cx={34} cy={30} rx={10} ry={5} fill={WHITE} opacity={0.5} transform="rotate(-38 34 30)" />

          {/* cheeks */}
          <ellipse cx={25} cy={58} rx={5.5} ry={3.2} fill={BLUSH} opacity={0.85} />
          <ellipse cx={71} cy={58} rx={5.5} ry={3.2} fill={BLUSH} opacity={0.85} />

          {/* face by mood */}
          {mood === "happy" && (
            <>
              <EyeWhite cx={EYE.lx} id={uid} />
              <EyeWhite cx={EYE.rx} id={uid} />
              <Pupils />
              <path d="M 48 52 L 56 57.5 L 48 63.5 L 40 57.5 Z" fill={BEAK} stroke={BEAK_DEEP} strokeWidth={2.4} />
              <path d="M 41.5 57.5 L 54.5 57.5" stroke={BEAK_DEEP} strokeWidth={2} />
            </>
          )}

          {mood === "wave" && (
            <>
              <HappyEyes />
              <path d="M 48 52 L 56 57.5 L 48 63.5 L 40 57.5 Z" fill={BEAK} stroke={BEAK_DEEP} strokeWidth={2.4} />
              <path d="M 41.5 57.5 L 54.5 57.5" stroke={BEAK_DEEP} strokeWidth={2} />
            </>
          )}

          {mood === "excited" && (
            <>
              <EyeWhite cx={EYE.lx} id={uid} />
              <EyeWhite cx={EYE.rx} id={uid} />
              <Pupils r={5.2} />
              <path d="M 48 50 L 57 56 L 48 60 L 39 56 Z" fill={BEAK} stroke={BEAK_DEEP} strokeWidth={2.4} />
              <path d="M 41 59 Q 48 71 55 59 Z" fill="#7A2A1A" stroke={BEAK_DEEP} strokeWidth={2} />
              <path d="M 44 64 Q 48 68 52 64 Z" fill="#FF7A8A" />
              <Sparkle cx={14} cy={24} s={7} />
              <Sparkle cx={82} cy={16} s={6} />
              <Sparkle cx={88} cy={40} s={4} />
            </>
          )}

          {mood === "thinking" && (
            <>
              <EyeWhite cx={EYE.lx} id={uid} />
              <EyeWhite cx={EYE.rx} id={uid} />
              <Pupils dx={3} dy={-2.5} />
              <path d="M 30 33 Q 37 31 44 33" fill="none" stroke={INK} strokeWidth={2.6} />
              <path d="M 52 29 Q 59 26 66 29" fill="none" stroke={INK} strokeWidth={2.6} />
              <path d="M 44 55 L 52 55 L 48 60 Z" fill={BEAK} stroke={BEAK_DEEP} strokeWidth={2.2} />
              <circle cx={84} cy={26} r={3} fill={WHITE} stroke={BODY_DEEP} strokeWidth={2} />
              <circle cx={89} cy={19} r={2.2} fill={WHITE} stroke={BODY_DEEP} strokeWidth={2} />
              <ellipse cx={84} cy={8} rx={10} ry={7} fill={WHITE} stroke={BODY_DEEP} strokeWidth={2.2} />
              <circle cx={80} cy={8} r={1.4} fill={INK} />
              <circle cx={84} cy={9} r={1.4} fill={INK} />
              <circle cx={88} cy={7} r={1.4} fill={INK} />
            </>
          )}

          {mood === "sleepy" && (
            <>
              <SleepyEyes />
              <path d="M 45 56 L 51 56 L 48 60 Z" fill={BEAK} stroke={BEAK_DEEP} strokeWidth={2.2} />
              <path d="M 22 38 C 26 16, 50 8, 60 20 C 52 22, 46 28, 46 36 Z" fill="#A895FF" stroke="#6B4FE0" strokeWidth={2.4} />
              <circle cx={61} cy={18} r={4.2} fill={WHITE} stroke="#E5E5E5" strokeWidth={2} />
              <path d="M 72 24 L 80 24 L 72 32 L 80 32" fill="none" stroke="#6B4FE0" strokeWidth={2.4} />
              <path d="M 84 10 L 90 10 L 84 16 L 90 16" fill="none" stroke="#6B4FE0" strokeWidth={2.2} />
            </>
          )}

          {mood === "worried" && (
            <>
              <EyeWhite cx={EYE.lx} id={uid} />
              <EyeWhite cx={EYE.rx} id={uid} />
              <Pupils dx={0} dy={2} r={3.8} />
              <path d="M 29 39 L 43 34" fill="none" stroke={INK} strokeWidth={2.8} />
              <path d="M 53 34 L 67 39" fill="none" stroke={INK} strokeWidth={2.8} />
              <path d="M 44 54 L 52 54 L 48 59 Z" fill={BEAK} stroke={BEAK_DEEP} strokeWidth={2.2} />
              <path d="M 43 62 Q 46 60 48 62 Q 50 64 53 62" fill="none" stroke={INK} strokeWidth={2.4} />
              <path d="M 80 28 C 86 36, 84 44, 80 44 C 76 44, 74 36, 80 28 Z" fill="#6FC3FF" stroke="#2A7CC7" strokeWidth={2} />
            </>
          )}

          {mood === "cook" && (
            <>
              <HappyEyes />
              <path d="M 48 52 L 56 57.5 L 48 63.5 L 40 57.5 Z" fill={BEAK} stroke={BEAK_DEEP} strokeWidth={2.4} />
              {/* chef hat */}
              <path d="M 30 32 C 26 14, 44 8, 48 18 C 52 8, 72 12, 66 30 L 66 36 L 30 36 Z" fill={WHITE} stroke="#E5E5E5" strokeWidth={2.4} />
              {/* bib */}
              <path d="M 31 72 C 38 86, 58 86, 65 72 L 65 84 C 58 93, 38 93, 31 84 Z" fill="#FF7A45" stroke="#D4531C" strokeWidth={2.4} />
              <circle cx={48} cy={82} r={3.6} fill={WHITE} />
              {/* spoon in the right wing */}
              <path d="M 74 56 L 88 40" stroke={BODY_DEEP} strokeWidth={3} />
              <ellipse cx={90} cy={36} rx={4.5} ry={6.2} fill={WHITE} stroke="#E5E5E5" strokeWidth={2.2} transform="rotate(40 90 36)" />
            </>
          )}
        </g>
      </svg>
    </span>
  );
}
