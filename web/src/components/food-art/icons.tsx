import type { LogAmount, MealSlot } from "@/lib/domain/types";
import { ArtSvg, Blush, Eye, HappyEye, Highlight, P, INK } from "./primitives";

/**
 * Small UI icon art: the four meal-slot icons and the three log faces —
 * the most-seen glyphs in the product, kept simple and bold.
 */

export function MealSlotIcon({ slot, size = 20, className = "" }: { slot: MealSlot; size?: number; className?: string }) {
  const common = { size, className, strokeWidth: 2.6 };
  if (slot === "breakfast")
    return (
      <ArtSvg {...common}>
        <circle cx={48} cy={48} r={16} fill={P.butter} />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <path key={a} d="M 48 22 L 48 12" strokeWidth={4} transform={"rotate(" + a + " 48 48)"} />
        ))}
        <Highlight cx={42} cy={42} rx={4} ry={2.4} rot={-35} />
      </ArtSvg>
    );
  if (slot === "lunch")
    return (
      <ArtSvg {...common}>
        <path d="M 18 50 A 30 22 0 0 0 78 50 Z" fill={P.peach} />
        <path d="M 12 50 L 84 50" strokeWidth={3.2} />
        <path d="M 46 32 c -4 4 4 8 0 12 c -2 3 0 6 2 8" fill="none" strokeWidth={2.2} opacity={0.55} />
      </ArtSvg>
    );
  if (slot === "snack")
    return (
      <ArtSvg {...common}>
        <path d="M 48 20 C 30 20 20 34 22 52 C 24 70 38 78 48 78 C 58 78 72 70 74 52 C 76 34 66 20 48 20 Z" fill={P.mint} />
        <path d="M 48 20 L 48 78" strokeWidth={2} opacity={0.5} />
        <path d="M 54 18 q 6 -8 14 -6 q -2 9 -14 6 Z" fill={P.mintDeep} strokeWidth={1.6} />
      </ArtSvg>
    );
  return (
    <ArtSvg {...common}>
      <path d="M 60 24 A 26 26 0 1 0 60 72 A 32 32 0 0 1 60 24 Z" fill={P.lilac} />
      <path d="M 24 30 l 2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z" fill={P.butter} strokeWidth={1.6} />
    </ArtSvg>
  );
}

export function LogFace({ amount, size = 28, className = "" }: { amount: LogAmount; size?: number; className?: string }) {
  const common = { size, className, strokeWidth: 2.4 };
  if (amount === "loved")
    return (
      <ArtSvg {...common}>
        <circle cx={48} cy={50} r={30} fill={P.mint} />
        <Highlight cx={36} cy={34} rx={6} ry={3.4} rot={-35} />
        <HappyEye cx={38} cy={46} w={5} h={6} />
        <HappyEye cx={58} cy={46} w={5} h={6} />
        <Blush cx={30} cy={56} rx={4.4} ry={2.6} />
        <Blush cx={66} cy={56} rx={4.4} ry={2.6} />
        <path d="M 40 58 Q 48 68 56 58 Z" fill={INK} stroke="none" />
      </ArtSvg>
    );
  if (amount === "some")
    return (
      <ArtSvg {...common}>
        <circle cx={48} cy={50} r={30} fill={P.butter} />
        <Highlight cx={36} cy={34} rx={6} ry={3.4} rot={-35} />
        <Eye cx={38} cy={46} r={2.8} glint="tr" />
        <Eye cx={58} cy={46} r={2.8} glint="tr" />
        <Blush cx={30} cy={56} rx={4} ry={2.4} />
        <Blush cx={66} cy={56} rx={4} ry={2.4} />
        <path d="M 41 60 Q 48 64 55 60" fill="none" />
      </ArtSvg>
    );
  return (
    <ArtSvg {...common}>
      <circle cx={48} cy={50} r={30} fill={P.sky} />
      <Highlight cx={36} cy={34} rx={6} ry={3.4} rot={-35} />
      <Eye cx={38} cy={46} r={2.8} glint="bl" />
      <Eye cx={58} cy={46} r={2.8} glint="br" />
      <path d="M 41 62 L 55 62" fill="none" />
      <path d="M 34 40 Q 38 37 42 40 M 54 40 Q 58 37 62 40" fill="none" strokeWidth={1.8} opacity={0.65} />
    </ArtSvg>
  );
}
