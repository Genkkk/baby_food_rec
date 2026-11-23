import type { PipMood } from "@/lib/domain/types";
import { ArtSvg, Blush, Eye, HappyEye, Highlight, SleepyEye, Sparkle, P, INK, WHITE } from "@/components/food-art/primitives";

/**
 * Pip — the TinyTable mascot. A round butter-yellow chick with a tiny orange
 * beak, blush, wing nubs, a three-feather tuft and two little feet. Moods
 * cover the product's speaking states (brief §7.3).
 */

export interface PipProps {
  mood?: PipMood;
  size?: number;
  className?: string;
  /** Adds the gentle bob (used by the tab button and hero). */
  animated?: boolean;
  title?: string;
}

const BODY = P.butter;
const BODY_DEEP = "#F4BE4E";

export function Pip({ mood = "happy", size = 64, className = "", animated = false, title }: PipProps) {
  return (
    <span className={"inline-block " + (animated ? "animate-pip-bob " : "") + className}>
      <ArtSvg size={size} title={title ?? (animated ? undefined : undefined)} strokeWidth={2.5}>
        {/* feet */}
        <path d="M 38 84 L 34 90 M 38 84 L 42 90 M 38 84 L 38 91" strokeWidth={2.2} />
        <path d="M 58 84 L 54 90 M 58 84 L 62 90 M 58 84 L 58 91" strokeWidth={2.2} />

        {/* body */}
        <ellipse cx={48} cy={56} rx={30} ry={28} fill={BODY} />
        {/* wing nubs */}
        <path d="M 19 56 Q 12 62 18 68 Q 24 72 26 64 Z" fill={BODY_DEEP} />
        <path d="M 77 56 Q 84 62 78 68 Q 72 72 70 64 Z" fill={BODY_DEEP} />

        {/* tuft: three feathers */}
        <path d="M 48 28 Q 45 18 40 16" fill="none" />
        <path d="M 48 28 Q 48 16 48 13" fill="none" />
        <path d="M 48 28 Q 51 18 56 16" fill="none" />

        <Highlight cx={34} cy={42} rx={7} ry={4} rot={-38} />
        <Blush cx={28} cy={62} rx={4.4} ry={2.6} />
        <Blush cx={68} cy={62} rx={4.4} ry={2.6} />

        {/* beak */}
        <path d="M 44 58 L 52 58 L 48 64 Z" fill={P.peach} />

        {mood === "happy" && (
          <>
            <Eye cx={39} cy={52} r={2.7} />
            <Eye cx={57} cy={52} r={2.7} />
            <path d="M 44 66 Q 48 69 52 66" fill="none" strokeWidth={2.2} />
          </>
        )}

        {mood === "wave" && (
          <>
            <HappyEye cx={39} cy={52} w={4.6} h={5} />
            <HappyEye cx={57} cy={52} w={4.6} h={5} />
            <path d="M 44 66 Q 48 70 52 66" fill="none" strokeWidth={2.2} />
            {/* raised waving wing */}
            <path d="M 76 46 Q 86 36 90 42 Q 86 44 84 50 Q 80 54 74 52 Z" fill={BODY_DEEP} />
            <path d="M 82 44 Q 86 41 89 42" fill="none" strokeWidth={1.8} />
          </>
        )}

        {mood === "excited" && (
          <>
            <Eye cx={39} cy={51} r={2.9} glint="tr" />
            <Eye cx={57} cy={51} r={2.9} glint="tl" />
            <path d="M 43 65 Q 48 73 53 65 Z" fill={INK} stroke="none" />
            <Sparkle cx={18} cy={26} s={6} />
            <Sparkle cx={80} cy={22} s={5} />
            <Sparkle cx={86} cy={44} s={4} />
          </>
        )}

        {mood === "thinking" && (
          <>
            <Eye cx={39} cy={50} r={2.7} glint="tr" />
            <Eye cx={57} cy={50} r={2.7} glint="tr" />
            <path d="M 44 65 Q 48 63 52 65" fill="none" strokeWidth={2.2} />
            {/* thought bubble */}
            <circle cx={80} cy={24} r={3} fill={WHITE} />
            <circle cx={86} cy={15} r={2} fill={WHITE} />
            <ellipse cx={82} cy={4} rx={9} ry={6.5} fill={WHITE} />
            <ellipse cx={79} cy={3} rx={1.1} ry={1.1} fill={INK} stroke="none" />
            <ellipse cx={82.5} cy={5} rx={1.1} ry={1.1} fill={INK} stroke="none" />
            <ellipse cx={85.5} cy={3} rx={1.1} ry={1.1} fill={INK} stroke="none" />
          </>
        )}

        {mood === "sleepy" && (
          <>
            <SleepyEye cx={39} cy={52} />
            <SleepyEye cx={57} cy={52} />
            <path d="M 45 66 Q 48 64 51 66" fill="none" strokeWidth={2.2} />
            {/* nightcap */}
            <path d="M 26 36 Q 30 18 52 16 Q 44 26 44 34 Z" fill={P.lilac} />
            <circle cx={53} cy={15} r={3.4} fill={WHITE} />
            {/* z z */}
            <path d="M 74 22 L 82 22 L 74 30 L 82 30" fill="none" strokeWidth={2} transform="translate(0 -4)" />
            <path d="M 84 8 L 89 8 L 84 13 L 89 13" fill="none" strokeWidth={1.8} />
          </>
        )}

        {mood === "worried" && (
          <>
            <Eye cx={39} cy={52} r={2.7} />
            <Eye cx={57} cy={52} r={2.7} />
            <path d="M 34 46 Q 39 43.5 44 46 M 52 46 Q 57 43.5 62 46" fill="none" strokeWidth={1.8} />
            <path d="M 44 67 Q 46 65 48 67 Q 50 69 52 67" fill="none" strokeWidth={2.2} />
            {/* sweat drop */}
            <path d="M 78 34 Q 82 40 78 43 Q 74 40 78 34 Z" fill={P.sky} strokeWidth={2} />
          </>
        )}

        {mood === "cook" && (
          <>
            <HappyEye cx={39} cy={52} w={4.6} h={5} />
            <HappyEye cx={57} cy={52} w={4.6} h={5} />
            <path d="M 44 66 Q 48 69 52 66" fill="none" strokeWidth={2.2} />
            {/* bib */}
            <path d="M 32 72 Q 48 90 64 72 L 64 84 Q 48 94 32 84 Z" fill={P.peachSoft} strokeWidth={2} />
            <circle cx={48} cy={80} r={3} fill={P.peach} strokeWidth={1.6} />
            {/* spoon held up */}
            <path d="M 78 52 Q 88 46 90 38" fill="none" strokeWidth={2.2} />
            <ellipse cx={91} cy={34} rx={5} ry={6.5} fill={WHITE} transform="rotate(24 91 34)" />
          </>
        )}
      </ArtSvg>
    </span>
  );
}
