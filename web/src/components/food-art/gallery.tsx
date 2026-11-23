import type { ReactElement } from "react";
import { P, INK, Eye, Blush, Highlight, Sparkle, Face, Leaf, Dots } from "./primitives";
import { Bowl, Spoon, Jar, Bottle, Can, Tub, Fish, Drumstick, Steak, Chop, CheeseWedge, Bean, HalfSlice, Sprig } from "./shapes";

export type Art = () => ReactElement;

/* ---------- local helpers ---------- */

function Star({ cx, cy, r, fill, inner = 0.45 }: { cx: number; cy: number; r: number; fill: string; inner?: number }) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = ((-90 + i * 36) * Math.PI) / 180;
    const rr = i % 2 === 0 ? r : r * inner;
    pts.push(`${i === 0 ? "M" : "L"} ${(cx + Math.cos(a) * rr).toFixed(2)} ${(cy + Math.sin(a) * rr).toFixed(2)}`);
  }
  return <path d={pts.join(" ") + " Z"} fill={fill} stroke="none" />;
}

function Crown({ x, y, s }: { x: number; y: number; s: number }) {
  return <Star cx={x} cy={y} r={s} fill={P.lilacDeep} inner={0.5} />;
}

/** A chickpea: a round blob with the little "beak". */
function Chickpea({ x, y, rot = 0 }: { x: number; y: number; rot?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <path d="M -9 4 C -13 -4 -6 -13 3 -12 C 7 -15 13 -10 10 -6 C 15 -1 12 9 4 11 C -3 14 -8 10 -9 4 Z" fill={P.butter} />
      <Highlight cx={-3} cy={-5} rx={3.5} ry={1.8} rot={-35} />
    </g>
  );
}

/** A pumpkin seed / teardrop. */
function Seed({ x, y, rot = 0, fill = P.mint }: { x: number; y: number; rot?: number; fill?: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <path d="M 0 -11 C 8 -10 11 2 0 11 C -11 2 -8 -10 0 -11 Z" fill={fill} />
      <Highlight cx={-2} cy={-3} rx={2} ry={3.5} rot={20} />
    </g>
  );
}

/** Strawberry body — shared by strawberry and mixed-berries. */
function StrawberryBody({ face = true }: { face?: boolean }) {
  return (
    <>
      <path d="M 48 30 L 48 16" fill="none" />
      <path d="M 48 30 L 32 24 L 40 32 L 30 40 L 42 38 L 48 46 L 54 38 L 66 40 L 56 32 L 64 24 Z" fill={P.mint} />
      <path d="M 48 30 C 32 30 22 40 24 52 C 26 66 38 78 48 84 C 58 78 70 66 72 52 C 74 40 64 30 48 30 Z" fill={P.berry} />
      <Dots pts={[[32, 50], [64, 50], [36, 62], [60, 62], [48, 72], [40, 42], [56, 42]]} r={1.3} fill={P.butter} opacity={0.9} />
      {face ? <Face cx={48} cy={50} gap={10} mouth="open" /> : null}
      <Highlight cx={32} cy={40} rx={5} ry={2.5} rot={-35} />
    </>
  );
}

/** A blobby, curly kale leaf pointing along +x. */
function CurlyLeaf({ x, y, rot = 0, s = 1 }: { x: number; y: number; rot?: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
      <path
        d="M 0 0 C -3 -8 5 -15 10 -11 C 13 -19 24 -18 24 -10 C 33 -12 37 -3 30 2 C 37 8 31 17 22 13 C 20 21 8 21 6 13 C -3 15 -7 7 0 0 Z"
        fill={P.mint}
      />
      <path d="M 2 1 L 26 1" fill="none" strokeWidth={1.3} opacity={0.45} />
    </g>
  );
}

/** A bumpy cloud of circles: satellites first, the centre last so it stays clean. */
function Florets({ fill, centre = P.paper }: { fill: string; centre?: string }) {
  return (
    <>
      <circle cx={28} cy={42} r={12} fill={fill} />
      <circle cx={68} cy={42} r={12} fill={fill} />
      <circle cx={38} cy={26} r={11} fill={fill} />
      <circle cx={58} cy={26} r={11} fill={fill} />
      <circle cx={48} cy={46} r={19} fill={centre} />
    </>
  );
}

/* ---------- the gallery ---------- */

export const FOOD_GALLERY: Record<string, Art> = {
  /* ======================= Grains ======================= */
  "oatmeal-infant": () => (
    <Bowl fill={P.sky} food={P.butterSoft} spoon>
      <Dots pts={[[40, 44], [50, 41], [58, 46], [46, 49]]} r={1.6} fill={P.butterDeep} opacity={0.5} />
    </Bowl>
  ),
  "rice-cereal": () => (
    <Bowl fill={P.peach} food={P.paper} spoon>
      <Dots pts={[[40, 44], [50, 41], [58, 46], [46, 49]]} r={1.5} fill={P.cocoaFaint} opacity={0.6} />
    </Bowl>
  ),
  "white-rice": () => (
    <Bowl fill={P.mint} food={P.paper}>
      <Dots pts={[[38, 46], [48, 42], [58, 46], [44, 50], [54, 50]]} r={1.5} fill={P.cocoaFaint} opacity={0.55} />
    </Bowl>
  ),
  "rolled-oats": () => (
    <Bowl fill={P.lilac} food={P.butterSoft}>
      <ellipse cx={40} cy={45} rx={3.2} ry={1.7} fill={P.butter} stroke="none" transform="rotate(-20 40 45)" />
      <ellipse cx={51} cy={42} rx={3.2} ry={1.7} fill={P.butter} stroke="none" transform="rotate(15 51 42)" />
      <ellipse cx={57} cy={48} rx={3.2} ry={1.7} fill={P.butter} stroke="none" transform="rotate(-30 57 48)" />
      <ellipse cx={45} cy={50} rx={3.2} ry={1.7} fill={P.butter} stroke="none" transform="rotate(25 45 50)" />
    </Bowl>
  ),
  quinoa: () => (
    <Bowl fill={P.peach} food={P.paper}>
      <path d="M 42 44 C 46 40 52 42 52 46 C 52 49 48 50 47 47" fill="none" strokeWidth={1.6} opacity={0.5} />
      <Dots pts={[[38, 48], [56, 46], [50, 52]]} r={1.4} fill={P.cocoaFaint} opacity={0.7} />
    </Bowl>
  ),
  couscous: () => (
    <Bowl fill={P.berry} food={P.butterSoft}>
      <Dots pts={[[38, 44], [46, 42], [54, 44], [42, 49], [50, 49], [58, 49]]} r={1.2} fill={P.peachDeep} opacity={0.6} />
    </Bowl>
  ),
  barley: () => (
    <Bowl fill={P.mint} food={P.butter}>
      <Dots pts={[[38, 45], [48, 42], [58, 45], [44, 50], [54, 50]]} r={2} fill={P.butterDeep} opacity={0.55} />
    </Bowl>
  ),
  "pasta-small": () => (
    <Bowl fill={P.peach} food={P.peachSoft}>
      <Sparkle cx={38} cy={45} s={4.5} fill={P.paper} />
      <Sparkle cx={50} cy={41} s={4} fill={P.paper} />
      <Sparkle cx={59} cy={47} s={4.5} fill={P.paper} />
    </Bowl>
  ),
  "bread-whole-wheat": () => (
    <g>
      <path d="M 22 36 C 22 22 36 18 48 22 C 60 18 74 22 74 36 L 74 70 Q 74 80 64 80 L 32 80 Q 22 80 22 70 Z" fill={P.butter} />
      <path d="M 27 38 C 27 27 37 25 48 28 C 59 25 69 27 69 38 L 69 75 L 27 75 Z" fill={P.butterSoft} stroke="none" />
      <Dots pts={[[40, 48], [56, 46], [46, 60], [60, 62], [36, 64]]} r={1.2} fill={P.butterDeep} opacity={0.45} />
      <Highlight cx={36} cy={40} rx={4} ry={2.5} rot={-30} />
    </g>
  ),
  "tortilla-flour": () => (
    <g>
      <circle cx={48} cy={52} r={32} fill={P.butterSoft} />
      <circle cx={48} cy={52} r={25} fill="none" opacity={0.25} />
      <Dots pts={[[36, 44], [58, 40], [62, 60], [40, 62], [50, 52]]} r={2} fill={P.peach} opacity={0.6} />
      <Highlight cx={36} cy={36} rx={6} ry={3} rot={-35} />
    </g>
  ),
  "corn-tortilla": () => (
    <g>
      <circle cx={48} cy={52} r={32} fill={P.creamDeep} />
      <circle cx={48} cy={52} r={25} fill="none" opacity={0.25} />
      <Dots pts={[[36, 44], [58, 40], [62, 60], [40, 62], [50, 52]]} r={2} fill={P.peachSoft} opacity={1} />
      <Highlight cx={36} cy={36} rx={6} ry={3} rot={-35} />
    </g>
  ),

  /* ======================= Vegetables ======================= */
  "sweet-potato": () => (
    <g>
      <path d="M 14 58 C 10 44 24 30 42 28 C 60 26 82 32 84 46 C 86 58 72 70 54 74 C 36 78 18 72 14 58 Z" fill={P.peach} />
      <Dots pts={[[34, 44], [52, 40], [66, 50], [44, 62]]} r={1.5} fill={P.peachDeep} opacity={0.7} />
      <Highlight cx={28} cy={46} rx={7} ry={3.5} rot={-30} />
    </g>
  ),
  potato: () => (
    <g>
      <path d="M 18 52 C 16 36 30 26 48 26 C 66 26 82 36 80 54 C 78 70 64 78 46 78 C 30 78 20 68 18 52 Z" fill={P.creamDeep} />
      <Dots pts={[[32, 44], [52, 40], [64, 52], [40, 62], [56, 66]]} r={1.5} fill={P.cocoaFaint} opacity={0.9} />
      <Highlight cx={30} cy={42} rx={6} ry={3} rot={-30} />
    </g>
  ),
  carrot: () => (
    <g>
      <Leaf x={48} y={30} rot={-150} len={16} w={7} vein={false} />
      <Leaf x={48} y={30} rot={-90} len={19} w={7} vein={false} />
      <Leaf x={48} y={30} rot={-30} len={16} w={7} vein={false} />
      <path d="M 36 30 L 60 30 C 60 48 56 70 50 84 Q 48 88 46 84 C 40 70 36 48 36 30 Z" fill={P.peach} />
      <path d="M 40 46 L 52 46 M 41 58 L 50 58 M 44 70 L 49 70" fill="none" strokeWidth={1.8} opacity={0.5} />
      <Highlight cx={41} cy={38} rx={2.5} ry={5} rot={0} />
    </g>
  ),
  broccoli: () => (
    <g>
      <path d="M 41 64 L 41 84 L 55 84 L 55 64 Z" fill={P.mintSoft} />
      <circle cx={28} cy={40} r={12} fill={P.mint} />
      <circle cx={68} cy={40} r={12} fill={P.mint} />
      <circle cx={38} cy={26} r={11} fill={P.mint} />
      <circle cx={58} cy={26} r={11} fill={P.mint} />
      <circle cx={48} cy={46} r={19} fill={P.mint} />
      <Face cx={48} cy={44} gap={10} />
      <Highlight cx={34} cy={22} rx={4.5} ry={2.2} rot={-35} />
    </g>
  ),
  spinach: () => (
    <g>
      <path d="M 48 86 L 48 64 M 48 74 L 30 58 M 48 74 L 66 58" fill="none" />
      <Leaf x={48} y={64} rot={-90} len={30} w={19} />
      <Leaf x={30} y={60} rot={-140} len={26} w={16} />
      <Leaf x={66} y={60} rot={-40} len={26} w={16} />
      <Highlight cx={44} cy={44} rx={5} ry={2.5} rot={-80} />
    </g>
  ),
  peas: () => (
    <g>
      <path d="M 12 48 Q 48 36 84 48 Q 48 70 12 48 Z" fill={P.mint} />
      <circle cx={30} cy={56} r={9} fill={P.mint} />
      <circle cx={48} cy={60} r={9} fill={P.mint} />
      <circle cx={66} cy={56} r={9} fill={P.mint} />
      <Highlight cx={27} cy={53} rx={3} ry={1.6} rot={-35} />
      <Highlight cx={45} cy={57} rx={3} ry={1.6} rot={-35} />
      <Highlight cx={63} cy={53} rx={3} ry={1.6} rot={-35} />
      <path d="M 12 50 Q 48 70 84 50 Q 48 96 12 50 Z" fill={P.mint} />
      <path d="M 84 48 L 92 42" fill="none" />
    </g>
  ),
  zucchini: () => (
    <g>
      <path d="M 40 20 C 34 40 34 64 42 84 Q 48 88 54 84 C 62 64 62 40 56 20 Z" fill={P.mint} />
      <path d="M 44 30 C 41 48 42 66 46 78" stroke={P.mintDeep} strokeWidth={1.6} opacity={0.5} fill="none" />
      <path d="M 52 28 C 50 46 51 64 54 76" stroke={P.mintDeep} strokeWidth={1.6} opacity={0.5} fill="none" />
      <rect x={44} y={12} width={8} height={10} rx={2.5} fill={P.cocoaSoft} />
      <Highlight cx={43} cy={30} rx={2.5} ry={7} rot={10} />
    </g>
  ),
  "butternut-squash": () => (
    <g>
      <rect x={44} y={10} width={8} height={12} rx={2.5} fill={P.cocoaSoft} />
      <path
        d="M 48 18 C 58 18 63 30 60 40 C 70 44 77 54 75 64 C 73 77 60 84 48 84 C 36 84 23 77 21 64 C 19 54 26 44 36 40 C 33 30 38 18 48 18 Z"
        fill={P.peach}
      />
      <path d="M 40 44 C 36 56 36 68 40 78" stroke={P.peachDeep} strokeWidth={1.6} opacity={0.45} fill="none" />
      <path d="M 56 44 C 60 56 60 68 56 78" stroke={P.peachDeep} strokeWidth={1.6} opacity={0.45} fill="none" />
      <Highlight cx={38} cy={30} rx={3} ry={6} rot={20} />
    </g>
  ),
  "green-bean": () => (
    <g>
      <path d="M 18 34 C 16 56 36 78 76 76" stroke={INK} strokeWidth={11} fill="none" />
      <path d="M 18 34 C 16 56 36 78 76 76" stroke={P.mint} strokeWidth={6} fill="none" />
      <path d="M 18 34 L 12 28" fill="none" />
      <path d="M 28 52 l 3 -3 M 42 64 l 3 -3 M 56 72 l 3 -3" stroke={P.mintDeep} strokeWidth={1.5} opacity={0.55} fill="none" />
    </g>
  ),
  "bell-pepper": () => (
    <g>
      <path d="M 48 30 L 48 18" strokeWidth={4} stroke={P.mintDeep} />
      <path d="M 36 30 L 60 30 C 74 30 80 42 78 56 C 76 72 62 82 48 82 C 34 82 20 72 18 56 C 16 42 22 30 36 30 Z" fill={P.berry} />
      <path d="M 40 32 C 36 46 36 66 40 80" stroke={P.berryDeep} strokeWidth={1.6} opacity={0.45} fill="none" />
      <path d="M 56 32 C 60 46 60 66 56 80" stroke={P.berryDeep} strokeWidth={1.6} opacity={0.45} fill="none" />
      <Highlight cx={30} cy={42} rx={5} ry={3} rot={-35} />
    </g>
  ),
  avocado: () => (
    <g>
      <path d="M 48 12 C 60 12 66 28 68 42 C 76 48 80 58 78 66 C 76 80 62 86 48 86 C 34 86 20 80 18 66 C 16 58 20 48 28 42 C 30 28 36 12 48 12 Z" fill={P.mint} />
      <path d="M 48 17 C 57 17 62 30 64 44 C 71 49 75 58 73 65 C 71 77 60 82 48 82 C 36 82 25 77 23 65 C 21 58 25 49 32 44 C 34 30 39 17 48 17 Z" fill={P.mintSoft} stroke="none" />
      <circle cx={48} cy={67} r={10} fill={P.cocoaSoft} />
      <Highlight cx={44} cy={63} rx={3} ry={2} rot={-35} />
      <Face cx={48} cy={46} gap={10} />
      <Highlight cx={40} cy={30} rx={4} ry={2.5} rot={-50} />
    </g>
  ),
  corn: () => (
    <g>
      <path d="M 34 86 C 16 78 12 56 26 40 C 28 54 32 66 38 76 Z" fill={P.mint} />
      <path d="M 62 86 C 80 78 84 56 70 40 C 68 54 64 66 58 76 Z" fill={P.mint} />
      <ellipse cx={48} cy={52} rx={16} ry={32} fill={P.butter} />
      <Dots
        pts={[[42, 36], [54, 36], [40, 48], [48, 46], [56, 48], [40, 60], [48, 58], [56, 60], [42, 72], [54, 72]]}
        r={1.8}
        fill={P.peachDeep}
        opacity={0.55}
      />
      <Highlight cx={41} cy={30} rx={3} ry={6} rot={20} />
    </g>
  ),
  cucumber: () => (
    <g transform="rotate(-28 48 52)">
      <path d="M 40 16 C 34 38 34 64 42 86 Q 48 90 54 86 C 62 64 62 38 56 16 Z" fill={P.mint} />
      <Dots pts={[[44, 30], [52, 36], [42, 44], [50, 52], [56, 46], [44, 62], [52, 70], [46, 78]]} r={1.5} fill={P.mintDeep} opacity={0.6} />
      <Highlight cx={42} cy={28} rx={2.5} ry={7} rot={10} />
    </g>
  ),
  mushroom: () => (
    <g>
      <path d="M 38 54 L 36 74 Q 48 84 60 74 L 58 54 Z" fill={P.paper} />
      <path d="M 14 54 C 14 32 30 18 48 18 C 66 18 82 32 82 54 Z" fill={P.peachSoft} />
      <Highlight cx={30} cy={38} rx={7} ry={3.5} rot={-35} />
    </g>
  ),
  tomato: () => (
    <g>
      <path d="M 48 30 L 48 18" strokeWidth={3} stroke={P.mintDeep} />
      <circle cx={48} cy={56} r={26} fill={P.berry} />
      <path d="M 48 30 L 34 26 L 42 34 L 38 44 L 48 38 L 58 44 L 54 34 L 62 26 Z" fill={P.mint} />
      <Highlight cx={34} cy={44} rx={6} ry={3} rot={-35} />
    </g>
  ),
  cauliflower: () => (
    <g>
      <Leaf x={48} y={84} rot={-150} len={26} w={11} vein={false} />
      <Leaf x={48} y={84} rot={-30} len={26} w={11} vein={false} />
      <Florets fill={P.paper} />
      <Highlight cx={40} cy={28} rx={6} ry={3} rot={-35} />
    </g>
  ),
  pumpkin: () => (
    <g>
      <rect x={43} y={10} width={10} height={16} rx={3} fill={P.cocoaSoft} />
      <path d="M 48 24 C 72 24 86 38 86 56 C 86 74 68 84 48 84 C 28 84 10 74 10 56 C 10 38 24 24 48 24 Z" fill={P.peach} />
      <path d="M 34 26 C 24 42 24 68 34 82 M 62 26 C 72 42 72 68 62 82" fill="none" opacity={0.4} />
      <path d="M 48 24 L 48 84" fill="none" opacity={0.25} />
      <Highlight cx={28} cy={40} rx={5} ry={3} rot={-35} />
    </g>
  ),
  asparagus: () => (
    <g>
      {[
        [32, 30],
        [48, 16],
        [64, 24],
      ].map(([x, top]) => (
        <g key={x}>
          <path d={`M ${x - 4} 86 L ${x - 4} ${top + 18} L ${x} ${top} L ${x + 4} ${top + 18} L ${x + 4} 86 Z`} fill={P.mint} />
          <path d={`M ${x - 4} ${top + 18} L ${x} ${top} L ${x + 4} ${top + 18} Z`} fill={P.mintDeep} />
          <path d={`M ${x - 3} ${top + 26} L ${x + 3} ${top + 24}`} fill="none" strokeWidth={1.5} opacity={0.5} />
        </g>
      ))}
    </g>
  ),
  beet: () => (
    <g>
      <path d="M 48 82 L 48 90" fill="none" />
      <Leaf x={48} y={32} rot={-140} len={20} w={8} vein={false} />
      <Leaf x={48} y={32} rot={-90} len={22} w={8} vein={false} />
      <Leaf x={48} y={32} rot={-40} len={20} w={8} vein={false} />
      <circle cx={48} cy={58} r={26} fill={P.berryDeep} />
      <path d="M 27 52 C 36 47 60 47 69 52" stroke={P.berry} strokeWidth={3} fill="none" opacity={0.8} />
      <Highlight cx={34} cy={46} rx={6} ry={3} rot={-35} />
    </g>
  ),
  kale: () => (
    <g>
      <path d="M 48 86 L 48 66 M 48 76 L 32 64 M 48 76 L 64 64" fill="none" />
      <CurlyLeaf x={32} y={66} rot={-145} s={0.9} />
      <CurlyLeaf x={64} y={66} rot={-35} s={0.9} />
      <CurlyLeaf x={48} y={68} rot={-90} s={1.05} />
      <Highlight cx={44} cy={46} rx={5} ry={2.5} rot={-80} />
    </g>
  ),
  cabbage: () => (
    <g>
      <circle cx={48} cy={54} r={30} fill={P.mint} />
      <circle cx={48} cy={54} r={11} fill={P.mintSoft} stroke="none" />
      <path d="M 28 36 C 20 50 22 68 32 78 M 68 36 C 76 50 74 68 64 78" fill="none" opacity={0.45} />
      <Highlight cx={32} cy={36} rx={6} ry={3} rot={-35} />
    </g>
  ),
  leek: () => (
    <g>
      <path d="M 40 58 C 36 40 36 26 44 12 C 50 26 48 42 48 58 Z" fill={P.mint} />
      <path d="M 56 58 C 62 40 62 24 54 10 C 50 26 50 42 50 58 Z" fill={P.mint} />
      <path d="M 40 56 L 40 86 L 56 86 L 56 56 Z" fill={P.paper} />
      <path d="M 44 60 L 44 82 M 52 60 L 52 82" fill="none" opacity={0.3} />
      <path d="M 40 86 L 36 92 M 48 86 L 48 93 M 56 86 L 60 92" fill="none" strokeWidth={1.5} />
      <Highlight cx={42} cy={66} rx={2.5} ry={6} rot={0} />
    </g>
  ),
  onion: () => (
    <g>
      <Leaf x={48} y={34} rot={-110} len={14} w={5} vein={false} />
      <Leaf x={48} y={34} rot={-70} len={14} w={5} vein={false} />
      <path d="M 48 84 C 28 84 16 70 18 54 C 20 40 32 32 48 32 C 64 32 76 40 78 54 C 80 70 68 84 48 84 Z" fill={P.butterSoft} />
      <path d="M 34 38 C 28 50 30 68 38 78 M 62 38 C 68 50 66 68 58 78" fill="none" opacity={0.35} />
      <Highlight cx={30} cy={46} rx={5} ry={3} rot={-35} />
    </g>
  ),
  "swede-rutabaga": () => (
    <g>
      <Leaf x={48} y={30} rot={-120} len={16} w={7} vein={false} />
      <Leaf x={48} y={30} rot={-60} len={16} w={7} vein={false} />
      <circle cx={48} cy={56} r={27} fill={P.butter} />
      <path d="M 21 56 A 27 27 0 0 1 75 56 Z" fill={P.lilac} />
      <circle cx={48} cy={56} r={27} fill="none" />
      <Highlight cx={34} cy={44} rx={6} ry={3} rot={-35} />
    </g>
  ),

  /* ======================= Fruits ======================= */
  banana: () => (
    <g>
      <path d="M 24 24 C 14 54 36 82 76 74 C 82 72 80 64 74 64 C 46 66 30 48 32 26 Q 28 20 24 24 Z" fill={P.butter} />
      <path d="M 30 34 C 30 52 44 64 66 68" stroke={P.butterDeep} strokeWidth={1.8} opacity={0.5} fill="none" />
      <path d="M 24 24 L 31 27" strokeWidth={5} stroke={P.cocoaSoft} fill="none" />
      <circle cx={77} cy={70} r={3} fill={P.cocoaSoft} stroke="none" />
      <Highlight cx={26} cy={40} rx={2.5} ry={7} rot={15} />
    </g>
  ),
  apple: () => (
    <g>
      <path d="M 48 30 L 48 16" fill="none" />
      <Leaf x={48} y={20} rot={-30} len={16} w={7} />
      <path d="M 48 30 C 40 22 22 26 20 46 C 18 64 32 82 48 80 C 64 82 78 64 76 46 C 74 26 56 22 48 30 Z" fill={P.berry} />
      <Highlight cx={32} cy={42} rx={7} ry={3.5} rot={-35} />
    </g>
  ),
  pear: () => (
    <g>
      <path d="M 48 20 Q 50 10 58 8" fill="none" />
      <Leaf x={56} y={10} rot={-20} len={15} w={7} />
      <path d="M 48 18 C 46 30 32 38 30 56 C 28 72 38 82 48 82 C 58 82 68 72 66 56 C 64 38 50 30 48 18 Z" fill={P.mint} />
      <Highlight cx={36} cy={54} rx={6} ry={3.5} rot={-35} />
    </g>
  ),
  blueberry: () => (
    <g>
      <Leaf x={48} y={44} rot={-70} len={14} w={6} vein={false} />
      <circle cx={28} cy={48} r={11} fill={P.lilac} />
      <Crown x={28} y={39} s={3} />
      <circle cx={68} cy={46} r={10} fill={P.lilac} />
      <Crown x={68} y={38} s={2.6} />
      <circle cx={48} cy={60} r={17} fill={P.lilac} />
      <Crown x={48} y={46} s={4} />
      <Highlight cx={40} cy={54} rx={5} ry={2.8} rot={-35} />
    </g>
  ),
  strawberry: () => <StrawberryBody />,
  mango: () => (
    <g>
      <path d="M 38 30 L 36 20" fill="none" />
      <Leaf x={37} y={24} rot={-40} len={15} w={7} />
      <g transform="rotate(-24 48 52)">
        <ellipse cx={48} cy={52} rx={32} ry={23} fill={P.butter} />
        <ellipse cx={58} cy={48} rx={13} ry={10} fill={P.peach} stroke="none" />
        <ellipse cx={48} cy={52} rx={32} ry={23} fill="none" />
        <Highlight cx={30} cy={44} rx={7} ry={3.5} rot={-20} />
      </g>
    </g>
  ),
  grape: () => (
    <g>
      <path d="M 48 30 L 48 16" fill="none" />
      <Leaf x={48} y={20} rot={-30} len={16} w={7} />
      <circle cx={36} cy={68} r={11} fill={P.lilac} />
      <circle cx={60} cy={68} r={11} fill={P.lilac} />
      <circle cx={26} cy={50} r={11} fill={P.lilac} />
      <circle cx={70} cy={50} r={11} fill={P.lilac} />
      <circle cx={48} cy={56} r={11} fill={P.lilac} />
      <circle cx={36} cy={38} r={11} fill={P.lilac} />
      <circle cx={60} cy={38} r={11} fill={P.lilac} />
      <Highlight cx={32} cy={34} rx={4} ry={2.2} rot={-35} />
    </g>
  ),
  peach: () => (
    <g>
      <path d="M 48 28 Q 50 18 58 16" fill="none" />
      <Leaf x={56} y={18} rot={-25} len={15} w={7} />
      <circle cx={48} cy={56} r={28} fill={P.peach} />
      <path d="M 48 28 C 38 40 38 72 48 84" stroke={P.peachDeep} strokeWidth={2} opacity={0.55} fill="none" />
      <Highlight cx={34} cy={44} rx={7} ry={3.5} rot={-35} />
    </g>
  ),
  watermelon: () => <HalfSlice rind={P.mint} pith={P.paper} flesh={P.berry} />,
  plum: () => (
    <g>
      <path d="M 48 30 Q 50 18 58 16" fill="none" />
      <Leaf x={56} y={18} rot={-25} len={15} w={7} />
      <circle cx={48} cy={56} r={26} fill={P.lilac} />
      <path d="M 48 30 C 39 42 39 70 48 82" stroke={P.lilacDeep} strokeWidth={2} opacity={0.5} fill="none" />
      <Highlight cx={34} cy={44} rx={6} ry={3} rot={-35} />
    </g>
  ),
  apricot: () => (
    <g>
      <path d="M 48 32 Q 50 20 58 18" fill="none" />
      <Leaf x={56} y={20} rot={-25} len={14} w={6} />
      <circle cx={48} cy={56} r={23} fill={P.peach} />
      <path d="M 48 33 C 40 44 40 68 48 79" stroke={P.peachDeep} strokeWidth={2} opacity={0.5} fill="none" />
      <Highlight cx={35} cy={46} rx={5} ry={2.8} rot={-35} />
    </g>
  ),
  kiwi: () => (
    <g>
      <circle cx={48} cy={52} r={32} fill={P.cocoaSoft} />
      <circle cx={48} cy={52} r={29} fill={P.mint} stroke="none" />
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i * 45 * Math.PI) / 180;
        return <path key={i} d={`M ${48 + Math.cos(a) * 12} ${52 + Math.sin(a) * 12} L ${48 + Math.cos(a) * 26} ${52 + Math.sin(a) * 26}`} stroke={P.mintSoft} strokeWidth={2} fill="none" />;
      })}
      <circle cx={48} cy={52} r={10} fill={P.paper} stroke="none" />
      {Array.from({ length: 8 }, (_, i) => {
        const a = ((i * 45 + 22) * Math.PI) / 180;
        return <circle key={i} cx={48 + Math.cos(a) * 16} cy={52 + Math.sin(a) * 16} r={1.5} fill={INK} stroke="none" />;
      })}
      <circle cx={48} cy={52} r={10} fill="none" strokeWidth={1.6} opacity={0.4} />
      <Highlight cx={36} cy={36} rx={6} ry={3} rot={-35} />
    </g>
  ),
  cherry: () => (
    <g>
      <path d="M 36 52 C 38 36 46 26 54 22 M 62 56 C 58 40 56 30 54 22" fill="none" />
      <Leaf x={54} y={22} rot={-30} len={15} w={7} />
      <circle cx={36} cy={62} r={14} fill={P.berry} />
      <circle cx={62} cy={66} r={14} fill={P.berry} />
      <Highlight cx={31} cy={56} rx={4} ry={2.2} rot={-35} />
      <Highlight cx={57} cy={60} rx={4} ry={2.2} rot={-35} />
    </g>
  ),
  "orange-mandarin": () => (
    <g>
      <Leaf x={50} y={28} rot={-35} len={16} w={7} />
      <circle cx={48} cy={56} r={27} fill={P.peach} />
      <path d="M 44 30 L 52 30" fill="none" strokeWidth={3} stroke={P.peachDeep} />
      <Dots pts={[[32, 50], [62, 46], [36, 66], [58, 68], [46, 74]]} r={1.2} fill={P.peachDeep} opacity={0.45} />
      <Highlight cx={34} cy={44} rx={6} ry={3} rot={-35} />
    </g>
  ),
  pineapple: () => (
    <g>
      <Leaf x={48} y={30} rot={-150} len={18} w={6} vein={false} />
      <Leaf x={48} y={30} rot={-110} len={22} w={6} vein={false} />
      <Leaf x={48} y={30} rot={-70} len={22} w={6} vein={false} />
      <Leaf x={48} y={30} rot={-30} len={18} w={6} vein={false} />
      <ellipse cx={48} cy={58} rx={24} ry={28} fill={P.butter} />
      <path d="M 30 44 L 66 72 M 26 56 L 56 82 M 40 34 L 70 58 M 66 44 L 30 72 M 70 56 L 40 82 M 56 34 L 26 58" stroke={P.peachDeep} strokeWidth={1.5} opacity={0.45} fill="none" />
      <Highlight cx={36} cy={42} rx={5} ry={2.5} rot={-35} />
    </g>
  ),
  cantaloupe: () => (
    <g>
      <HalfSlice rind={P.mintSoft} pith={P.paper} flesh={P.peach} seeds={false} />
      <ellipse cx={48} cy={50} rx={9} ry={7} fill={P.paper} stroke="none" />
      <Dots pts={[[44, 49], [50, 47], [48, 53]]} r={1.5} fill={INK} opacity={0.85} />
    </g>
  ),
  "dried-fruit": () => (
    <g>
      <ellipse cx={40} cy={56} rx={14} ry={26} fill={P.cocoaSoft} />
      <path d="M 34 40 C 32 50 32 62 34 72 M 44 36 C 46 48 46 64 44 76" stroke={P.cream} strokeWidth={1.6} opacity={0.45} fill="none" />
      <ellipse cx={66} cy={66} rx={9} ry={12} fill={P.cocoaSoft} />
      <Highlight cx={34} cy={42} rx={3} ry={6} rot={15} />
    </g>
  ),
  "coconut-flesh": () => (
    <g>
      <circle cx={48} cy={52} r={31} fill={P.cocoaSoft} />
      <circle cx={48} cy={52} r={25} fill={P.paper} stroke="none" />
      <circle cx={48} cy={52} r={17} fill={P.cream} stroke="none" />
      <Highlight cx={36} cy={38} rx={6} ry={3} rot={-35} />
    </g>
  ),
  "mixed-berries": () => (
    <g>
      <g transform="translate(26 50) scale(0.62) translate(-48 -56)">
        <StrawberryBody face={false} />
      </g>
      <circle cx={64} cy={42} r={12} fill={P.lilac} />
      <Crown x={64} y={32} s={3.4} />
      <circle cx={56} cy={70} r={7} fill={P.berry} />
      <circle cx={70} cy={68} r={7} fill={P.berry} />
      <circle cx={63} cy={79} r={7} fill={P.berry} />
      <Highlight cx={58} cy={36} rx={3.5} ry={2} rot={-35} />
    </g>
  ),

  /* ======================= Meat & poultry ======================= */
  chicken: () => <Drumstick meat={P.butter} skin={P.butterDeep} />,
  turkey: () => <Drumstick meat={P.peachSoft} skin={P.peach} />,
  beef: () => <Steak fill={P.berrySoft} />,
  pork: () => <Chop fill={P.peachSoft} />,
  lamb: () => <Chop fill={P.berrySoft} />,
  "liver-chicken": () => (
    <g>
      <path
        d="M 18 50 C 16 34 32 24 48 30 C 56 22 74 26 78 40 C 84 50 78 64 66 66 C 60 76 40 78 32 68 C 22 70 16 60 18 50 Z"
        fill={P.berryDeep}
      />
      <path d="M 48 32 C 46 44 50 58 48 70" stroke={P.berry} strokeWidth={2.5} opacity={0.8} fill="none" />
      <Highlight cx={30} cy={40} rx={6} ry={3} rot={-35} />
    </g>
  ),

  /* ======================= Fish & seafood ======================= */
  salmon: () => (
    <Fish fill={P.peach} fin={P.peachDeep}>
      <path d="M 26 44 C 30 50 30 58 26 64 M 36 38 C 40 46 40 60 36 68 M 46 34 C 50 42 50 64 46 72" stroke={P.paper} strokeWidth={2.5} opacity={0.75} fill="none" />
    </Fish>
  ),
  cod: () => (
    <Fish fill={P.paper} fin={P.sky}>
      <Dots pts={[[30, 48], [40, 58], [32, 62], [48, 46], [56, 60], [44, 68]]} r={1.6} fill={P.sky} opacity={0.9} />
    </Fish>
  ),
  sardines: () => (
    <g>
      <g transform="translate(9.6 10.4) scale(0.8) translate(0 -17)">
        <Fish fill={P.sky} fin={P.skyDeep}>
          <path d="M 28 48 C 34 54 34 58 28 64" stroke={P.paper} strokeWidth={2} opacity={0.8} fill="none" />
        </Fish>
      </g>
      <g transform="translate(9.6 10.4) scale(0.8) translate(0 17)">
        <Fish fill={P.sky} fin={P.skyDeep}>
          <path d="M 28 48 C 34 54 34 58 28 64" stroke={P.paper} strokeWidth={2} opacity={0.8} fill="none" />
        </Fish>
      </g>
    </g>
  ),
  "light-tuna-canned": () => (
    <Can label={P.sky}>
      <g transform="translate(48 51) scale(0.42) translate(-48 -52)">
        <Fish fill={P.paper} fin={P.skySoft} />
      </g>
    </Can>
  ),
  trout: () => (
    <Fish fill={P.peachSoft} fin={P.peach}>
      <Dots pts={[[28, 48], [38, 56], [30, 62], [46, 44], [54, 60], [44, 66]]} r={1.6} fill={P.cocoaSoft} opacity={0.8} />
    </Fish>
  ),
  "plaice-flounder": () => (
    <Fish fill={P.paper} fin={P.sky}>
      <Dots pts={[[28, 48], [38, 58], [30, 62], [48, 44], [56, 60], [44, 68], [36, 40]]} r={1.8} fill={P.berry} opacity={0.85} />
    </Fish>
  ),
  shrimp: () => (
    <g>
      <path d="M 30 26 C 58 14 86 34 78 58 C 72 76 50 84 36 72 C 32 68 34 62 38 62 C 48 70 62 66 66 54 C 70 40 56 28 40 34 C 34 36 30 32 30 26 Z" fill={P.peach} />
      <path d="M 48 22 C 50 28 50 32 48 36 M 60 26 C 59 32 57 36 53 40 M 70 36 C 66 40 62 44 58 46" stroke={P.peachDeep} strokeWidth={1.8} opacity={0.6} fill="none" />
      <path d="M 30 26 L 14 16 L 20 28 L 12 36 L 30 34 Z" fill={P.peachDeep} />
      <Eye cx={42} cy={30} r={2.2} />
      <path d="M 46 74 L 44 82 M 54 76 L 54 84 M 62 72 L 64 80" fill="none" strokeWidth={2} />
      <Highlight cx={68} cy={36} rx={5} ry={2.5} rot={40} />
    </g>
  ),

  /* ======================= Egg ======================= */
  egg: () => (
    <g>
      <path d="M 48 14 C 62 14 74 38 74 58 A 26 24 0 0 1 22 58 C 22 38 34 14 48 14 Z" fill={P.paper} />
      <Face cx={48} cy={54} gap={10} />
      <Highlight cx={38} cy={32} rx={5} ry={3} rot={-40} />
    </g>
  ),

  /* ======================= Dairy ======================= */
  "yogurt-whole": () => <YogurtCup lid={P.peach} label={P.butterSoft} dot={P.butter} />,
  "greek-yogurt": () => <YogurtCup lid={P.mint} label={P.mintSoft} dot={P.mintDeep} />,
  "cheese-cheddar": () => <CheeseWedge fill={P.peach} />,
  parmesan: () => <CheeseWedge fill={P.butter} />,
  "milk-cows": () => (
    <Bottle fill={P.paper} cap={P.sky} label={P.skySoft}>
      <path d="M 44 62 c 3 -4 8 -1 6 3 c -2 4 -7 2 -6 -3 Z" fill={INK} stroke="none" />
    </Bottle>
  ),
  ricotta: () => <Tub tone={P.lilac} />,
  "cottage-cheese": () => <Tub tone={P.sky} />,
  "cream-cheese": () => <Tub tone={P.peach} />,
  mascarpone: () => <Tub tone={P.berry} />,
  butter: () => (
    <g>
      <path d="M 18 44 L 34 28 L 78 28 L 62 44 Z" fill={P.butterSoft} />
      <path d="M 62 44 L 78 28 L 78 64 Q 78 70 72 70 L 62 80 Z" fill={P.butter} />
      <path d="M 18 44 L 62 44 L 62 80 L 24 80 Q 18 80 18 74 Z" fill={P.butter} />
      <Highlight cx={28} cy={52} rx={5} ry={2.5} rot={-10} />
    </g>
  ),

  /* ======================= Legumes ======================= */
  lentils: () => (
    <Bowl fill={P.paper} food={P.peachSoft}>
      <Dots pts={[[38, 44], [46, 42], [54, 44], [42, 49], [50, 49], [58, 49]]} r={1.7} fill={P.peachDeep} opacity={0.65} />
    </Bowl>
  ),
  chickpeas: () => (
    <g>
      <Chickpea x={34} y={64} rot={-20} />
      <Chickpea x={62} y={64} rot={25} />
      <Chickpea x={48} y={42} rot={5} />
    </g>
  ),
  "black-beans": () => (
    <g>
      <Bean x={36} y={64} rot={-20} fill={P.cocoaSoft} />
      <Bean x={60} y={64} rot={20} fill={P.cocoaSoft} />
      <Bean x={48} y={42} rot={0} fill={P.cocoaSoft} r={9} />
    </g>
  ),
  "white-beans": () => (
    <g>
      <Bean x={36} y={64} rot={-20} fill={P.paper} />
      <Bean x={60} y={64} rot={20} fill={P.paper} />
      <Bean x={48} y={42} rot={0} fill={P.paper} r={9} />
    </g>
  ),
  tofu: () => (
    <g>
      <path d="M 24 38 L 48 26 L 72 38 L 48 50 Z" fill={P.paper} />
      <path d="M 24 38 L 48 50 L 48 82 L 24 70 Z" fill={P.creamDeep} />
      <path d="M 48 50 L 72 38 L 72 70 L 48 82 Z" fill={P.cream} />
      <Leaf x={48} y={30} rot={-20} len={12} w={5} vein={false} />
      <Highlight cx={40} cy={34} rx={4} ry={2} rot={-20} />
    </g>
  ),
  edamame: () => (
    <g>
      <path d="M 16 42 C 22 68 56 86 82 64 C 76 48 44 32 16 42 Z" fill={P.mint} />
      <path d="M 32 48 C 36 58 42 64 50 68 M 46 44 C 50 54 56 60 64 64" stroke={P.mintDeep} strokeWidth={1.6} opacity={0.5} fill="none" />
      <path d="M 16 42 L 10 36" fill="none" />
      <Highlight cx={28} cy={46} rx={5} ry={2.5} rot={20} />
    </g>
  ),
  "split-peas": () => (
    <Bowl fill={P.mint} food={P.butter}>
      <Dots pts={[[38, 44], [46, 42], [54, 44], [42, 49], [50, 49], [58, 49]]} r={1.7} fill={P.butterDeep} opacity={0.55} />
    </Bowl>
  ),

  /* ======================= Nuts & seeds ======================= */
  "peanut-butter": () => (
    <Jar fill={P.peachSoft} lid={P.peach} label={P.butter}>
      <path d="M 42 62 C 38 58 40 53 44 54 C 45 50 51 50 52 54 C 56 53 58 58 54 62 C 52 65 44 65 42 62 Z" fill={P.butterSoft} strokeWidth={1.6} />
    </Jar>
  ),
  "almond-butter": () => (
    <Jar fill={P.peachSoft} lid={P.lilac} label={P.lilacSoft}>
      <path d="M 48 51 C 54 55 55 61 48 64 C 41 61 42 55 48 51 Z" fill={P.paper} strokeWidth={1.6} />
    </Jar>
  ),
  tahini: () => (
    <Jar fill={P.cream} lid={P.paper} label={P.butterSoft}>
      <Dots pts={[[42, 57], [48, 55], [54, 58], [46, 61], [52, 61]]} r={1.5} fill={INK} opacity={0.8} />
    </Jar>
  ),
  "cashew-butter": () => (
    <Jar fill={P.butterSoft} lid={P.butter} label={P.peachSoft}>
      <path d="M 42 60 C 40 54 46 50 52 52 C 58 54 58 60 54 62 C 56 58 52 55 48 56 C 44 57 44 60 46 62 Z" fill={P.paper} strokeWidth={1.6} />
    </Jar>
  ),
  "sunflower-butter": () => (
    <Jar fill={P.butter} lid={P.sky} label={P.skySoft}>
      <Star cx={48} cy={58} r={6.5} fill={P.paper} inner={0.55} />
      <circle cx={48} cy={58} r={2.6} fill={P.butterDeep} stroke="none" />
    </Jar>
  ),
  chia: () => (
    <Bowl cx={48} top={54} w={44} h={22} fill={P.sky} food={P.paper} spoon>
      <Dots pts={[[40, 49], [46, 47], [52, 49], [44, 52], [50, 52]]} r={1.3} fill={INK} opacity={0.8} />
    </Bowl>
  ),
  flaxseed: () => (
    <g transform="rotate(18 48 56)">
      <Spoon x={36} y={56} angle={0} len={36} />
      <Dots pts={[[34, 53], [38, 55], [35, 58], [39, 59], [37, 52]]} r={1.6} fill={P.butterDeep} opacity={0.8} />
    </g>
  ),
  "hemp-seeds": () => (
    <Bowl cx={48} top={54} w={44} h={22} fill={P.mint} food={P.mintSoft}>
      <Dots pts={[[40, 49], [46, 47], [52, 49], [44, 52], [50, 52], [56, 52]]} r={1.5} fill={P.mintDeep} opacity={0.7} />
    </Bowl>
  ),
  "pumpkin-seeds": () => (
    <g>
      <Seed x={34} y={44} rot={-30} />
      <Seed x={60} y={48} rot={30} />
      <Seed x={46} y={68} rot={0} />
    </g>
  ),
  walnut: () => (
    <g>
      <path d="M 48 20 C 70 20 84 38 82 58 C 80 78 64 86 48 86 C 32 86 16 78 14 58 C 12 38 26 20 48 20 Z" fill={P.creamDeep} />
      <path d="M 48 22 C 38 36 58 46 48 58 C 38 70 56 76 48 84" stroke={P.cocoaSoft} strokeWidth={2} fill="none" />
      <path d="M 28 34 C 34 44 26 54 32 64 M 68 34 C 62 44 70 54 64 64" stroke={P.cocoaSoft} strokeWidth={1.6} fill="none" opacity={0.7} />
      <Highlight cx={30} cy={36} rx={5} ry={2.5} rot={-35} />
    </g>
  ),

  /* ======================= Fats & oils ======================= */
  "olive-oil": () => (
    <Bottle fill={P.butterSoft} cap={P.mintDeep} label={P.mintSoft}>
      <circle cx={44} cy={65} r={4} fill={P.mintDeep} strokeWidth={1.6} />
      <circle cx={52} cy={65} r={4} fill={P.mintDeep} strokeWidth={1.6} />
    </Bottle>
  ),
  "avocado-oil": () => (
    <Bottle fill={P.butterSoft} cap={P.cocoaSoft} label={P.mintSoft}>
      <circle cx={48} cy={65} r={5} fill={P.mint} strokeWidth={1.6} />
      <circle cx={48} cy={65} r={2} fill={P.cocoaSoft} stroke="none" />
    </Bottle>
  ),
  "coconut-milk": () => (
    <Can label={P.lilac}>
      <circle cx={48} cy={51} r={6} fill={P.paper} strokeWidth={1.6} />
      <circle cx={48} cy={51} r={2.5} fill={P.cream} stroke="none" />
    </Can>
  ),

  /* ======================= Herbs & spices ======================= */
  dill: () => (
    <g>
      <path d="M 48 86 L 48 28" fill="none" />
      <path d="M 48 62 L 28 46 M 48 62 L 68 46 M 48 46 L 34 30 M 48 46 L 62 30 M 48 30 L 40 16 M 48 30 L 56 16" stroke={P.mint} strokeWidth={3.2} fill="none" />
      <Dots pts={[[28, 46], [68, 46], [34, 30], [62, 30], [40, 16], [56, 16], [48, 24]]} r={2.4} fill={P.mint} opacity={1} />
    </g>
  ),
  oregano: () => (
    <Sprig
      leaves={[
        [47, 68, -160, 12],
        [47, 58, -20, 12],
        [48, 50, -160, 12],
        [48, 40, -20, 12],
        [49, 32, -120, 12],
        [49, 26, -60, 12],
      ]}
    />
  ),
  thyme: () => (
    <Sprig
      leaves={[
        [47, 70, -160, 8],
        [47, 62, -20, 8],
        [47, 54, -160, 8],
        [48, 46, -20, 8],
        [48, 38, -160, 8],
        [49, 30, -20, 8],
        [49, 22, -90, 8],
      ]}
    />
  ),
  rosemary: () => (
    <Sprig
      needle
      leaves={[
        [47, 70, -165, 14],
        [47, 62, -15, 14],
        [48, 54, -165, 14],
        [48, 46, -15, 14],
        [49, 38, -160, 14],
        [49, 30, -20, 14],
        [49, 24, -90, 12],
      ]}
    />
  ),
  basil: () => (
    <Sprig
      leaves={[
        [47, 70, -150, 24],
        [47, 70, -30, 24],
        [48, 48, -110, 22],
        [48, 48, -70, 22],
      ]}
    />
  ),
  ginger: () => (
    <g>
      <path
        d="M 22 54 C 18 40 30 30 44 34 C 50 24 64 26 66 38 C 78 40 80 54 70 60 C 74 70 62 78 54 70 C 46 78 30 74 28 64 C 20 64 20 58 22 54 Z"
        fill={P.butterSoft}
      />
      <Dots pts={[[36, 46], [52, 44], [60, 56], [42, 62]]} r={1.3} fill={P.cocoaFaint} opacity={0.9} />
      <Highlight cx={32} cy={44} rx={5} ry={2.5} rot={-30} />
    </g>
  ),
  turmeric: () => (
    <Jar top={40} w={40} h={38} fill={P.butter} lid={P.peach} label={P.paper}>
      <path d="M 43 59 C 44 55 50 54 52 57 C 55 56 56 60 53 62 C 50 64 44 63 43 59 Z" fill={P.peach} strokeWidth={1.4} />
    </Jar>
  ),
  "mild-curry-powder": () => (
    <Jar top={40} w={40} h={38} fill={P.peach} lid={P.butter} label={P.paper}>
      <Dots pts={[[43, 58], [48, 56], [53, 58], [46, 61], [51, 61]]} r={1.5} fill={P.butterDeep} opacity={0.8} />
    </Jar>
  ),
  nutmeg: () => (
    <Jar top={40} w={40} h={38} fill={P.creamDeep} lid={P.cocoaSoft} label={P.paper}>
      <ellipse cx={48} cy={58} rx={5} ry={4} fill={P.cocoaSoft} strokeWidth={1.4} />
    </Jar>
  ),
  "vanilla-bean-powder": () => (
    <Jar top={40} w={40} h={38} fill={P.creamDeep} lid={P.cocoaSoft} label={P.paper}>
      <path d="M 41 61 L 55 55" strokeWidth={3} stroke={INK} fill="none" />
    </Jar>
  ),
  "mild-paprika": () => (
    <Jar top={40} w={40} h={38} fill={P.berry} lid={P.peach} label={P.paper}>
      <Dots pts={[[43, 58], [48, 56], [53, 58], [46, 61], [51, 61]]} r={1.5} fill={P.berryDeep} opacity={0.8} />
    </Jar>
  ),
  cinnamon: () => (
    <g>
      <rect x={28} y={28} width={13} height={46} rx={6} fill={P.cocoaSoft} transform="rotate(-12 34 51)" />
      <rect x={47} y={30} width={13} height={46} rx={6} fill={P.peachSoft} transform="rotate(8 54 53)" />
      <path d="M 52 38 L 56 68" stroke={P.cocoaSoft} strokeWidth={1.6} opacity={0.6} fill="none" />
      <Highlight cx={31} cy={36} rx={2} ry={6} rot={-12} />
    </g>
  ),
  garlic: () => (
    <g>
      <path
        d="M 48 82 C 30 82 18 70 20 56 C 22 44 32 38 36 28 C 40 20 44 26 48 26 C 52 26 56 20 60 28 C 64 38 74 44 76 56 C 78 70 66 82 48 82 Z"
        fill={P.paper}
      />
      <path d="M 40 34 C 36 48 36 66 40 78 M 56 34 C 60 48 60 66 56 78" fill="none" opacity={0.35} />
      <path d="M 48 26 L 48 14" fill="none" />
      <Highlight cx={28} cy={52} rx={3} ry={6} rot={20} />
    </g>
  ),

  /* ======================= Pantry ======================= */
  "tomato-passata": () => (
    <Jar fill={P.berry} lid={P.paper} label={P.berrySoft}>
      <circle cx={48} cy={58} r={5} fill={P.berry} strokeWidth={1.4} />
    </Jar>
  ),
  applesauce: () => (
    <Jar fill={P.peachSoft} lid={P.butter} label={P.paper}>
      <circle cx={48} cy={58} r={5} fill={P.peach} strokeWidth={1.4} />
    </Jar>
  ),
  "veg-stock-low-sodium": () => (
    <Can label={P.mintSoft}>
      <path d="M 42 56 L 54 46 M 46 58 L 56 50" stroke={P.peachDeep} strokeWidth={3.2} fill="none" />
      <Leaf x={54} y={46} rot={-60} len={9} w={4} vein={false} />
    </Can>
  ),
  salt: () => (
    <g>
      <path d="M 34 40 L 34 78 Q 34 84 40 84 L 56 84 Q 62 84 62 78 L 62 40 Z" fill={P.paper} />
      <path d="M 34 40 L 40 24 L 56 24 L 62 40 Z" fill={P.sky} />
      <Dots pts={[[44, 30], [52, 30], [48, 34]]} r={1.4} fill={INK} opacity={0.8} />
      <Dots pts={[[42, 56], [54, 56], [48, 66], [42, 72], [54, 72]]} r={1.4} fill={P.sky} opacity={0.9} />
      <Highlight cx={38} cy={50} rx={2.5} ry={6} rot={0} />
    </g>
  ),
  sugar: () => (
    <g>
      <path d="M 30 50 L 40 40 L 68 40 L 58 50 Z" fill={P.paper} />
      <path d="M 58 50 L 68 40 L 68 68 L 58 78 Z" fill={P.cream} />
      <path d="M 30 50 L 58 50 L 58 78 L 30 78 Z" fill={P.paper} />
      <Highlight cx={38} cy={58} rx={4} ry={2} rot={-10} />
    </g>
  ),
  "vanilla-extract": () => (
    <Bottle w={26} h={44} fill={P.cocoaSoft} cap={P.paper} label={P.creamDeep}>
      <path d="M 44 64 L 52 60" strokeWidth={2.5} stroke={INK} fill="none" />
    </Bottle>
  ),
  "rice-cakes": () => (
    <g>
      <ellipse cx={44} cy={66} rx={24} ry={10} fill={P.paper} />
      <ellipse cx={52} cy={50} rx={24} ry={10} fill={P.paper} />
      <Dots pts={[[40, 48], [52, 46], [62, 50], [46, 52]]} r={1.4} fill={P.cocoaFaint} opacity={0.6} />
      <Highlight cx={38} cy={48} rx={5} ry={2} rot={-15} />
    </g>
  ),
};

/* ---------- shared compositions ---------- */

function YogurtCup({ lid, label, dot }: { lid: string; label: string; dot: string }) {
  return (
    <g>
      <path d="M 30 34 L 34 80 Q 48 86 62 80 L 66 34 Z" fill={P.paper} />
      <rect x={33} y={52} width={30} height={16} rx={4} fill={label} stroke="none" />
      <circle cx={48} cy={60} r={3.5} fill={dot} stroke="none" />
      <ellipse cx={48} cy={34} rx={18} ry={6} fill={lid} />
      <Highlight cx={36} cy={44} rx={3} ry={5} rot={0} />
    </g>
  );
}
