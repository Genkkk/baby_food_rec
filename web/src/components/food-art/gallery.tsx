import type { ReactElement, ReactNode } from "react";
import {
  ArtFace,
  C,
  Highlight,
  Leaf,
  PUPIL,
  Shade,
  Tone,
  circlePath,
  ellipsePath,
  line,
  paint,
} from "./primitives";
import { Bowl, Bottle, Bean, Can, CheeseWedge, Chop, Drumstick, Fish, HalfSlice, Jar, Sprig, Steak, Tub } from "./shapes";

export type Art = () => ReactElement;

/* ---------- local helpers ---------- */

const BLUSH_ON_RED = "#FFC7D1";

function Star({ cx, cy, r, tone, inner = 0.45, solid = false }: { cx: number; cy: number; r: number; tone: Tone; inner?: number; solid?: boolean }) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = ((-90 + i * 36) * Math.PI) / 180;
    const rr = i % 2 === 0 ? r : r * inner;
    pts.push(`${i === 0 ? "M" : "L"} ${(cx + Math.cos(a) * rr).toFixed(2)} ${(cy + Math.sin(a) * rr).toFixed(2)}`);
  }
  return solid ? (
    <path d={pts.join(" ") + " Z"} fill={tone.deep} stroke="none" />
  ) : (
    <path d={pts.join(" ") + " Z"} {...paint(tone)} strokeWidth={2.4} />
  );
}

/** A round body with its crescent shade; children draw on top. */
function Ball({ cx = 48, cy = 54, r = 34, tone, k = 0.35, children }: { cx?: number; cy?: number; r?: number; tone: Tone; k?: number; children?: ReactNode }) {
  const d = circlePath(cx, cy, r);
  return (
    <>
      <path d={d} {...paint(tone)} />
      <Shade d={d} cx={cx} cy={cy} r={r} tone={tone} k={k} />
      {children}
    </>
  );
}

/** Stem + leaf sitting on top of a fruit. */
function StemLeaf({ x, y, len = 14, rot = -30, leafLen = 20, curve = 0 }: { x: number; y: number; len?: number; rot?: number; leafLen?: number; curve?: number }) {
  return (
    <>
      <path d={`M ${x} ${y} Q ${x + curve} ${y - len / 2} ${x + curve * 0.6} ${y - len}`} {...line(C.brown, 4)} />
      <Leaf x={x + curve * 0.6} y={y - len + 3} rot={rot} len={leafLen} w={leafLen * 0.46} tone={C.green} />
    </>
  );
}

/** A chickpea: a plump blob with the little "beak". */
function Chickpea({ x, y, rot = 0, tone }: { x: number; y: number; rot?: number; tone: Tone }) {
  const body = "M -12 5 C -17 -5 -8 -17 4 -16 C 9 -20 17 -13 13 -8 C 20 -1 16 12 5 15 C -4 19 -11 13 -12 5 Z";
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <path d={body} {...paint(tone)} />
      <Shade d={body} cx={0} cy={0} r={14} tone={tone} />
      <Highlight cx={-4} cy={-6} rx={4.5} ry={2.2} rot={-35} />
    </g>
  );
}

/** A pumpkin seed / teardrop. */
function Seed({ x, y, rot = 0, tone }: { x: number; y: number; rot?: number; tone: Tone }) {
  const body = "M 0 -15 C 7 -15 12 -6 11 2 C 10 10 5 14 0 14 C -5 14 -10 10 -11 2 C -12 -6 -7 -15 0 -15 Z";
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <path d={body} {...paint(tone)} />
      <Shade d={body} cx={0} cy={0} r={14} tone={tone} opacity={0.3} />
      <Highlight cx={-4.5} cy={-5} rx={2.4} ry={4.5} rot={15} />
    </g>
  );
}

/** Strawberry — shared by strawberry and mixed-berries. */
function StrawberryBody({ face = true }: { face?: boolean }) {
  const body = "M 48 28 C 28 28 14 40 16 54 C 18 70 36 84 48 90 C 60 84 78 70 80 54 C 82 40 68 28 48 28 Z";
  return (
    <>
      <path d="M 48 28 L 48 12" {...line(C.brown, 4)} />
      <path d="M 48 30 L 26 20 L 38 32 L 22 42 L 40 40 L 48 52 L 56 40 L 74 42 L 58 32 L 70 20 Z" {...paint(C.green)} />
      <path d={body} {...paint(C.berry)} />
      <Shade d={body} cx={48} cy={56} r={36} tone={C.berry} />
      {[
        [28, 50],
        [68, 50],
        [34, 70],
        [62, 70],
        [48, 80],
      ].map(([x, y]) => (
        <ellipse key={x} cx={x} cy={y} rx={2.1} ry={3.1} fill={C.cream.base} stroke="none" />
      ))}
      {face ? <ArtFace cx={48} cy={54} tone={C.berry} gap={14} blush={BLUSH_ON_RED} mouthY={8} /> : null}
      <Highlight cx={30} cy={40} rx={7} ry={3.5} rot={-35} />
    </>
  );
}

/** A blobby, curly kale leaf pointing along +x. */
function CurlyLeaf({ x, y, rot = 0, s = 1, tone }: { x: number; y: number; rot?: number; s?: number; tone: Tone }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
      <path
        d="M 0 0 C -3 -8 5 -15 10 -11 C 13 -19 24 -18 24 -10 C 33 -12 37 -3 30 2 C 37 8 31 17 22 13 C 20 21 8 21 6 13 C -3 15 -7 7 0 0 Z"
        {...paint(tone)}
      />
      <path d="M 3 1 L 26 1" {...line(tone, 2)} opacity={0.5} />
    </g>
  );
}

function Crown({ x, y, s }: { x: number; y: number; s: number }) {
  return <Star cx={x} cy={y} r={s} tone={C.lilac} inner={0.5} solid />;
}

function YogurtCup({ tone }: { tone: Tone }) {
  const body = "M 18 34 L 26 82 Q 48 90 70 82 L 78 34 Z";
  return (
    <g>
      <path d={body} fill="#FFFFFF" stroke={tone.deep} />
      <Shade d={body} cx={48} cy={60} r={30} tone={tone} opacity={0.22} k={-0.3} />
      <rect x={24} y={54} width={48} height={18} rx={5} fill={tone.base} stroke="none" />
      <ellipse cx={48} cy={34} rx={28} ry={9.5} {...paint(tone)} />
      <ellipse cx={48} cy={34} rx={20} ry={5.5} fill="#FFFFFF" opacity={0.45} stroke="none" />
      <Highlight cx={30} cy={44} rx={3} ry={7} rot={0} />
    </g>
  );
}

/** Grains in a bowl (shared by rice / oats / seeds). */
function Grains({ pts, r, fill, opacity = 0.5 }: { pts: Array<[number, number]>; r: number; fill: string; opacity?: number }) {
  return (
    <>
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill={fill} opacity={opacity} stroke="none" />
      ))}
    </>
  );
}

/* ---------- the gallery ---------- */

export const FOOD_GALLERY: Record<string, Art> = {
  /* ======================= Grains ======================= */
  "oatmeal-infant": () => (
    <Bowl tone={C.sky} food={C.cream} spoon>
      <path d="M 32 44 Q 48 37 64 44" {...line(C.butter, 3.5)} opacity={0.7} />
    </Bowl>
  ),
  "rice-cereal": () => (
    <Bowl tone={C.peach} food={C.cream} spoon>
      <path d="M 32 44 Q 48 37 64 44" {...line(C.butter, 3.5)} opacity={0.7} />
    </Bowl>
  ),
  "white-rice": () => (
    <Bowl tone={C.mint} food={C.cream}>
      {[[-22, -24], [2, 18], [22, -10]].map(([dx, rot]) => (
        <ellipse key={rot} cx={48 + dx} cy={42} rx={4.2} ry={2.1} fill={C.cream.deep} opacity={0.45} stroke="none" transform={`rotate(${rot} ${48 + dx} 42)`} />
      ))}
    </Bowl>
  ),
  "rolled-oats": () => (
    <Bowl tone={C.lilac} food={C.cream}>
      {[
        [36, 44, -20],
        [50, 40, 15],
        [60, 47, -30],
        [44, 50, 25],
      ].map(([x, y, rot]) => (
        <ellipse key={rot} cx={x} cy={y} rx={4.6} ry={2.6} fill={C.butter.base} stroke={C.butter.deep} strokeWidth={1.6} transform={`rotate(${rot} ${x} ${y})`} />
      ))}
    </Bowl>
  ),
  quinoa: () => (
    <Bowl tone={C.peach} food={C.cream}>
      <path d="M 40 44 C 46 38 56 42 52 48 C 50 51 46 50 46 47" {...line(C.butter, 3.2)} opacity={0.8} />
    </Bowl>
  ),
  couscous: () => (
    <Bowl tone={C.berry} food={C.cream}>
      <Grains pts={[[36, 44], [46, 41], [56, 44], [42, 49], [52, 49], [60, 49]]} r={2.8} fill={C.peach.deep} opacity={0.55} />
    </Bowl>
  ),
  barley: () => (
    <Bowl tone={C.mint} food={C.cream}>
      <Grains pts={[[36, 44], [48, 41], [60, 44], [42, 50], [54, 50]]} r={3.4} fill={C.butter.deep} opacity={0.45} />
    </Bowl>
  ),
  "pasta-small": () => (
    <Bowl tone={C.butter} food={C.cream}>
      <Star cx={36} cy={45} r={7} tone={C.butter} />
      <Star cx={51} cy={40} r={6} tone={C.butter} />
      <Star cx={61} cy={47} r={7} tone={C.butter} />
    </Bowl>
  ),
  "bread-whole-wheat": () => {
    const crust = "M 16 36 C 16 16 32 10 48 17 C 64 10 80 16 80 36 L 80 72 Q 80 84 68 84 L 28 84 Q 16 84 16 72 Z";
    return (
      <g>
        <path d={crust} {...paint(C.butter)} />
        <Shade d={crust} cx={48} cy={50} r={36} tone={C.butter} />
        <path d="M 23 38 C 23 24 35 19 48 25 C 61 19 73 24 73 38 L 73 78 L 23 78 Z" fill={C.cream.base} stroke="none" />
        <Highlight cx={34} cy={34} rx={6} ry={3} rot={-30} />
      </g>
    );
  },
  "tortilla-flour": () => (
    <g>
      <circle cx={48} cy={44} r={34} fill={C.cream.base} stroke={C.tan.deep} />
      <circle cx={48} cy={56} r={34} fill={C.cream.base} stroke="none" />
      <Shade d={circlePath(48, 56, 34)} cx={48} cy={56} r={34} tone={C.tan} opacity={0.25} />
      <circle cx={48} cy={56} r={34} fill="none" stroke={C.tan.deep} />
      <circle cx={48} cy={56} r={26} fill="none" stroke={C.tan.deep} strokeWidth={2.6} opacity={0.5} />
      {[
        [34, 42, -20],
        [62, 44, 15],
        [64, 70, -10],
        [36, 70, 25],
      ].map(([x, y, rot]) => (
        <ellipse key={rot} cx={x} cy={y} rx={6.5} ry={4} fill={C.peach.base} opacity={0.85} stroke="none" transform={`rotate(${rot} ${x} ${y})`} />
      ))}
      <Highlight cx={34} cy={30} rx={8} ry={4} rot={-35} />
    </g>
  ),
  "corn-tortilla": () => (
    <Ball cx={48} cy={52} r={36} tone={C.butter}>
      {[
        [34, 38, -20],
        [62, 40, 15],
        [64, 66, -10],
        [36, 66, 25],
      ].map(([x, y, rot]) => (
        <ellipse key={rot} cx={x} cy={y} rx={5.5} ry={3.4} fill={C.peach.base} opacity={0.6} stroke="none" transform={`rotate(${rot} ${x} ${y})`} />
      ))}
    </Ball>
  ),

  /* ======================= Vegetables ======================= */
  "sweet-potato": () => {
    const d = "M 8 56 C 4 40 20 26 42 24 C 62 22 86 30 88 46 C 90 60 74 72 52 76 C 32 80 12 72 8 56 Z";
    return (
      <g>
        <path d={d} {...paint(C.peach)} />
        <Shade d={d} cx={48} cy={50} r={42} tone={C.peach} />
        <path d="M 30 44 l 6 -1 M 52 38 l 6 1 M 64 54 l 5 2" {...line(C.peach, 2.8)} opacity={0.7} />
        <Highlight cx={28} cy={44} rx={9} ry={4.5} rot={-30} />
      </g>
    );
  },
  potato: () => {
    const d = "M 12 52 C 10 34 26 24 48 24 C 70 24 88 34 86 54 C 84 72 68 80 46 80 C 28 80 14 70 12 52 Z";
    return (
      <g>
        <path d={d} {...paint(C.tan)} />
        <Shade d={d} cx={48} cy={52} r={38} tone={C.tan} />
        <path d="M 30 44 l 6 -1 M 54 40 l 6 1 M 62 60 l 5 2" {...line(C.tan, 2.8)} opacity={0.7} />
        <Highlight cx={28} cy={42} rx={8} ry={4} rot={-30} />
      </g>
    );
  },
  carrot: () => {
    const d = "M 33 30 L 63 30 C 63 52 59 76 50 90 Q 48 94 46 90 C 37 76 33 52 33 30 Z";
    return (
      <g>
        <Leaf x={48} y={30} rot={-150} len={22} w={9} tone={C.green} vein={false} />
        <Leaf x={48} y={30} rot={-90} len={26} w={9} tone={C.mint} vein={false} />
        <Leaf x={48} y={30} rot={-30} len={22} w={9} tone={C.green} vein={false} />
        <path d={d} {...paint(C.peach)} />
        <Shade d={d} cx={48} cy={56} r={30} tone={C.peach} />
        <path d="M 39 48 L 54 48 M 41 62 L 51 62 M 45 76 L 51 76" {...line(C.peach, 3)} opacity={0.6} />
        <Highlight cx={39} cy={38} rx={3} ry={7} rot={0} />
      </g>
    );
  },
  broccoli: () => (
    <g>
      <path d="M 39 88 L 39 60 L 57 60 L 57 88 Z" {...paint(C.mint)} />
      <circle cx={24} cy={42} r={16} {...paint(C.green)} />
      <circle cx={72} cy={42} r={16} {...paint(C.green)} />
      <circle cx={36} cy={22} r={14} {...paint(C.green)} />
      <circle cx={60} cy={22} r={14} {...paint(C.green)} />
      <circle cx={48} cy={46} r={25} {...paint(C.green)} />
      <Shade d={circlePath(48, 46, 25)} cx={48} cy={46} r={25} tone={C.green} />
      <ArtFace cx={48} cy={44} tone={C.green} gap={14} />
      <Highlight cx={31} cy={16} rx={6} ry={3} rot={-35} />
    </g>
  ),
  spinach: () => (
    <g>
      <path d="M 48 90 L 48 66 M 48 78 L 30 64 M 48 78 L 66 64" {...line(C.green, 4)} />
      <Leaf x={30} y={64} rot={-140} len={32} w={22} tone={C.green} />
      <Leaf x={66} y={64} rot={-40} len={32} w={22} tone={C.green} />
      <Leaf x={48} y={68} rot={-90} len={40} w={24} tone={C.mint} />
      <Highlight cx={44} cy={44} rx={6} ry={3} rot={-80} />
    </g>
  ),
  peas: () => (
    <g>
      <path d="M 8 46 Q 48 30 88 46 Q 48 72 8 46 Z" {...paint(C.mint)} />
      {[26, 48, 70].map((x, i) => (
        <g key={x}>
          <circle cx={x} cy={i === 1 ? 60 : 56} r={12} {...paint(C.mint)} />
          <Highlight cx={x - 4} cy={(i === 1 ? 60 : 56) - 4} rx={3.4} ry={1.8} rot={-35} />
        </g>
      ))}
      <path d="M 8 48 Q 48 72 88 48 Q 48 98 8 48 Z" {...paint(C.green)} />
      <path d="M 88 46 L 95 40" {...line(C.green, 3.5)} />
    </g>
  ),
  zucchini: () => {
    const d = "M 38 16 C 30 40 30 66 40 86 Q 48 92 56 86 C 66 66 66 40 58 16 Z";
    return (
      <g>
        <path d={d} {...paint(C.green)} />
        <Shade d={d} cx={48} cy={52} r={28} tone={C.green} />
        <path d="M 43 28 C 41 46 42 66 46 80 M 52 28 C 51 46 52 66 55 78" stroke={C.mint.base} strokeWidth={4} fill="none" opacity={0.8} strokeLinecap="round" />
        <rect x={43} y={8} width={10} height={12} rx={4} {...paint(C.brown)} />
        <Highlight cx={42} cy={30} rx={3} ry={8} rot={10} />
      </g>
    );
  },
  "butternut-squash": () => {
    const d = "M 48 14 C 60 14 66 28 63 40 C 74 44 82 56 80 66 C 78 80 64 88 48 88 C 32 88 18 80 16 66 C 14 56 22 44 33 40 C 30 28 36 14 48 14 Z";
    return (
      <g>
        <rect x={43} y={6} width={10} height={12} rx={4} {...paint(C.brown)} />
        <path d={d} {...paint(C.peach)} />
        <Shade d={d} cx={48} cy={56} r={34} tone={C.peach} />
        <path d="M 40 46 C 36 58 36 70 40 80 M 56 46 C 60 58 60 70 56 80" {...line(C.peach, 2.6)} opacity={0.5} />
        <Highlight cx={38} cy={30} rx={3.5} ry={7} rot={20} />
      </g>
    );
  },
  "green-bean": () => (
    <g>
      <path d="M 14 30 C 12 54 34 80 80 78" stroke={C.green.deep} strokeWidth={20} fill="none" strokeLinecap="round" />
      <path d="M 14 30 C 12 54 34 80 80 78" stroke={C.green.base} strokeWidth={13.5} fill="none" strokeLinecap="round" />
      <path d="M 14 30 L 7 23" {...line(C.green, 4)} />
      <path d="M 30 50 q 3 -4 6 -1 M 46 64 q 3 -4 6 -1 M 62 72 q 3 -4 6 -1" {...line(C.green, 2.6)} opacity={0.6} />
    </g>
  ),
  "bell-pepper": () => {
    const d = "M 36 28 L 60 28 C 76 28 86 42 85 58 C 84 74 74 86 62 84 Q 54 90 48 86 Q 42 90 34 84 C 22 86 12 74 11 58 C 10 42 20 28 36 28 Z";
    return (
      <g>
        <path d="M 48 28 L 48 12" {...line(C.green, 5)} />
        <Leaf x={48} y={14} rot={-30} len={18} w={8} tone={C.green} vein={false} />
        <path d={d} {...paint(C.berry)} />
        <Shade d={d} cx={48} cy={56} r={36} tone={C.berry} />
        <path d="M 30 38 C 24 50 24 68 30 78" stroke="#FF8A9C" strokeWidth={4.5} fill="none" strokeLinecap="round" opacity={0.8} />
        <path d="M 42 32 C 39 48 39 68 42 82 M 56 32 C 59 48 59 68 56 82" {...line(C.berry, 2.6)} opacity={0.5} />
        <Highlight cx={28} cy={42} rx={6} ry={3.2} rot={-35} />
      </g>
    );
  },
  avocado: () => (
    <g>
      <path d="M 48 8 C 62 8 68 26 70 40 C 80 46 84 58 82 68 C 80 82 66 90 48 90 C 30 90 16 82 14 68 C 12 58 16 46 26 40 C 28 26 34 8 48 8 Z" {...paint(C.green)} />
      <path d="M 48 13 C 58 13 63 28 65 43 C 73 48 78 58 76 67 C 74 78 62 85 48 85 C 34 85 22 78 20 67 C 18 58 23 48 31 43 C 33 28 38 13 48 13 Z" fill={C.lime.base} stroke="none" />
      <circle cx={48} cy={68} r={13} {...paint(C.brown)} />
      <Highlight cx={43} cy={63} rx={4} ry={2.4} rot={-35} />
      <ArtFace cx={48} cy={46} tone={C.lime} gap={14} />
      <Highlight cx={38} cy={28} rx={4.5} ry={2.6} rot={-50} />
    </g>
  ),
  corn: () => (
    <g>
      <path d="M 30 90 C 8 80 6 50 22 32 C 26 52 30 70 38 80 Z" {...paint(C.green)} />
      <path d="M 66 90 C 88 80 90 50 74 32 C 70 52 66 70 58 80 Z" {...paint(C.green)} />
      <ellipse cx={48} cy={52} rx={21} ry={38} {...paint(C.butter)} />
      <Grains
        pts={[[41, 34], [55, 34], [38, 52], [48, 50], [58, 52], [41, 70], [55, 70], [48, 84]]}
        r={3}
        fill={C.butter.deep}
        opacity={0.5}
      />
      <Highlight cx={40} cy={28} rx={3.5} ry={8} rot={15} />
    </g>
  ),
  cucumber: () => (
    <g transform="rotate(-30 48 52)">
      <path d="M 38 14 C 30 38 30 66 40 86 Q 48 92 56 86 C 66 66 66 38 58 14 Z" {...paint(C.mint)} />
      <Shade d="M 38 14 C 30 38 30 66 40 86 Q 48 92 56 86 C 66 66 66 38 58 14 Z" cx={48} cy={52} r={28} tone={C.mint} />
      <Grains pts={[[44, 30], [52, 38], [42, 48], [50, 58], [56, 70]]} r={2.4} fill={C.green.deep} opacity={0.6} />
      <rect x={43} y={6} width={10} height={12} rx={4} {...paint(C.brown)} />
      <Highlight cx={42} cy={26} rx={3} ry={8} rot={10} />
    </g>
  ),
  mushroom: () => {
    const cap = "M 8 52 C 8 30 28 12 48 12 C 68 12 88 30 88 52 Z";
    return (
      <g>
        <path d="M 38 52 L 36 76 Q 48 86 60 76 L 58 52 Z" {...paint(C.cream)} />
        <path d={cap} {...paint(C.tan)} />
        <Shade d={cap} cx={48} cy={52} r={40} tone={C.tan} />
        <Highlight cx={28} cy={36} rx={9} ry={4.5} rot={-35} />
      </g>
    );
  },
  tomato: () => (
    <Ball cx={48} cy={56} r={34} tone={C.berry}>
      <path d="M 48 30 L 48 12" {...line(C.green, 5)} />
      <Star cx={48} cy={31} r={15} tone={C.green} />
      <ArtFace cx={48} cy={56} tone={C.berry} gap={14} blush={BLUSH_ON_RED} />
      <Highlight cx={31} cy={40} rx={9} ry={4.5} rot={-35} />
    </Ball>
  ),
  cauliflower: () => (
    <g>
      <Leaf x={48} y={88} rot={-150} len={30} w={12} tone={C.green} vein={false} />
      <Leaf x={48} y={88} rot={-30} len={30} w={12} tone={C.green} vein={false} />
      <circle cx={22} cy={42} r={16} fill={C.cream.base} stroke={C.tan.deep} />
      <circle cx={74} cy={42} r={16} fill={C.cream.base} stroke={C.tan.deep} />
      <circle cx={34} cy={22} r={15} fill={C.cream.base} stroke={C.tan.deep} />
      <circle cx={62} cy={22} r={15} fill={C.cream.base} stroke={C.tan.deep} />
      <circle cx={48} cy={46} r={25} fill={C.cream.base} stroke={C.tan.deep} />
      <Shade d={circlePath(48, 46, 25)} cx={48} cy={46} r={25} tone={C.tan} opacity={0.35} />
      <Highlight cx={36} cy={22} rx={6.5} ry={3.2} rot={-35} />
    </g>
  ),
  pumpkin: () => {
    const d = "M 48 22 C 74 22 90 38 90 56 C 90 74 70 86 48 86 C 26 86 6 74 6 56 C 6 38 22 22 48 22 Z";
    return (
      <g>
        <rect x={42} y={6} width={12} height={18} rx={4} {...paint(C.brown)} />
        <path d={d} {...paint(C.peach)} />
        <Shade d={d} cx={48} cy={56} r={42} tone={C.peach} />
        <path d="M 32 24 C 20 40 20 70 32 84 M 64 24 C 76 40 76 70 64 84" {...line(C.peach, 2.8)} opacity={0.55} />
        <path d="M 48 22 L 48 86" {...line(C.peach, 2.4)} opacity={0.3} />
        <Highlight cx={26} cy={40} rx={6} ry={3.2} rot={-35} />
      </g>
    );
  },
  asparagus: () => (
    <g>
      {[
        [28, 30],
        [48, 14],
        [68, 22],
      ].map(([x, top]) => (
        <g key={x}>
          <path d={`M ${x - 6} 90 L ${x - 6} ${top + 22} L ${x} ${top} L ${x + 6} ${top + 22} L ${x + 6} 90 Z`} {...paint(C.mint)} />
          <path d={`M ${x - 6} ${top + 22} L ${x} ${top} L ${x + 6} ${top + 22} Z`} {...paint(C.green)} />
          <path d={`M ${x - 3} ${top + 28} L ${x + 3} ${top + 26}`} {...line(C.green, 2.6)} opacity={0.6} />
        </g>
      ))}
    </g>
  ),
  beet: () => (
    <g>
      <path d="M 48 86 L 48 95" {...line(C.berry, 4)} />
      <Leaf x={48} y={34} rot={-140} len={22} w={9} tone={C.green} vein={false} />
      <Leaf x={48} y={34} rot={-90} len={25} w={9} tone={C.green} vein={false} />
      <Leaf x={48} y={34} rot={-40} len={22} w={9} tone={C.green} vein={false} />
      <Ball cx={48} cy={58} r={30} tone={C.berry}>
        <path d="M 24 54 C 36 48 60 48 72 54" stroke="#FF8A9C" strokeWidth={3.5} fill="none" opacity={0.85} strokeLinecap="round" />
      </Ball>
    </g>
  ),
  kale: () => (
    <g>
      <path d="M 48 90 L 48 70 M 48 80 L 34 70 M 48 80 L 62 70" {...line(C.green, 4)} />
      <CurlyLeaf x={34} y={70} rot={-145} s={0.95} tone={C.green} />
      <CurlyLeaf x={62} y={70} rot={-35} s={0.95} tone={C.green} />
      <CurlyLeaf x={48} y={72} rot={-90} s={1.3} tone={C.mint} />
      <Highlight cx={44} cy={46} rx={6} ry={3} rot={-80} />
    </g>
  ),
  cabbage: () => (
    <Ball cx={48} cy={52} r={36} tone={C.mint}>
      <circle cx={48} cy={52} r={12} fill={C.lime.base} stroke="none" />
      <path d="M 24 32 C 14 48 16 70 28 82 M 72 32 C 82 48 80 70 68 82" {...line(C.mint, 2.8)} opacity={0.5} />
      <Highlight cx={30} cy={32} rx={8} ry={4} rot={-35} />
    </Ball>
  ),
  leek: () => (
    <g>
      <path d="M 38 58 C 32 40 32 22 42 6 C 50 24 48 42 48 58 Z" {...paint(C.green)} />
      <path d="M 58 58 C 64 40 64 20 54 6 C 50 24 50 42 50 58 Z" {...paint(C.mint)} />
      <path d="M 36 56 L 36 88 L 60 88 L 60 56 Z" {...paint(C.cream)} />
      <path d="M 43 60 L 43 84 M 53 60 L 53 84" {...line(C.cream, 2.6)} opacity={0.6} />
      <path d="M 36 88 L 31 94 M 48 88 L 48 95 M 60 88 L 65 94" {...line(C.cream, 2.6)} />
      <Highlight cx={38} cy={66} rx={3} ry={7} rot={0} />
    </g>
  ),
  onion: () => {
    const d = "M 48 86 C 24 86 10 70 12 52 C 14 36 28 28 48 28 C 68 28 82 36 84 52 C 86 70 72 86 48 86 Z";
    return (
      <g>
        <Leaf x={48} y={32} rot={-110} len={18} w={7} tone={C.green} vein={false} />
        <Leaf x={48} y={32} rot={-70} len={18} w={7} tone={C.green} vein={false} />
        <path d={d} {...paint(C.tan)} />
        <Shade d={d} cx={48} cy={54} r={36} tone={C.tan} />
        <path d="M 32 36 C 24 50 26 70 36 80 M 64 36 C 72 50 70 70 60 80" {...line(C.tan, 2.8)} opacity={0.5} />
        <Highlight cx={28} cy={46} rx={7} ry={3.5} rot={-35} />
      </g>
    );
  },
  "swede-rutabaga": () => (
    <g>
      <Leaf x={48} y={28} rot={-120} len={20} w={8} tone={C.green} vein={false} />
      <Leaf x={48} y={28} rot={-60} len={20} w={8} tone={C.green} vein={false} />
      <path d={circlePath(48, 56, 33)} fill={C.butter.base} stroke={C.butter.deep} />
      <path d="M 15 56 A 33 33 0 0 1 81 56 Z" fill={C.lilac.base} stroke={C.lilac.deep} />
      <Shade d={circlePath(48, 56, 33)} cx={48} cy={56} r={33} tone={C.lilac} opacity={0.3} />
      <Highlight cx={32} cy={44} rx={8} ry={4} rot={-35} />
    </g>
  ),

  /* ======================= Fruits ======================= */
  banana: () => {
    const d = "M 20 20 C 8 52 32 84 78 76 C 84 74 84 64 76 64 C 46 66 28 46 30 22 Q 24 14 20 20 Z";
    return (
      <g>
        <path d={d} {...paint(C.butter)} />
        <Shade d={d} cx={46} cy={50} r={36} tone={C.butter} />
        <path d="M 27 36 C 28 54 44 68 66 70" {...line(C.butter, 3)} opacity={0.5} />
        <path d="M 20 20 L 29 24" stroke={C.brown.deep} strokeWidth={7} strokeLinecap="round" fill="none" />
        <circle cx={78} cy={71} r={4} {...paint(C.brown)} strokeWidth={2} />
        <Highlight cx={22} cy={40} rx={3.5} ry={9} rot={15} />
      </g>
    );
  },
  apple: () => {
    const d = "M 48 28 C 40 18 16 22 14 46 C 12 66 30 88 48 86 C 66 88 84 66 82 46 C 80 22 56 18 48 28 Z";
    return (
      <g>
        <path d="M 48 28 L 48 12" {...line(C.brown, 4)} />
        <Leaf x={48} y={18} rot={-30} len={20} w={9} tone={C.green} />
        <path d={d} {...paint(C.berry)} />
        <Shade d={d} cx={48} cy={54} r={36} tone={C.berry} />
        <Highlight cx={30} cy={42} rx={10} ry={5} rot={-35} />
      </g>
    );
  },
  pear: () => {
    const d = "M 48 14 C 46 28 28 36 26 56 C 24 74 36 86 48 86 C 60 86 72 74 70 56 C 68 36 50 28 48 14 Z";
    return (
      <g>
        <path d="M 48 14 Q 50 8 58 6" {...line(C.brown, 4)} />
        <Leaf x={56} y={8} rot={-25} len={20} w={9} tone={C.green} />
        <path d={d} {...paint(C.lime)} />
        <Shade d={d} cx={48} cy={56} r={34} tone={C.lime} />
        <Highlight cx={34} cy={54} rx={8} ry={4} rot={-35} />
      </g>
    );
  },
  blueberry: () => (
    <g>
      <Leaf x={50} y={44} rot={-75} len={20} w={8} tone={C.green} vein={false} />
      <circle cx={24} cy={46} r={15} {...paint(C.lilac)} />
      <Crown x={24} y={34} s={4.5} />
      <circle cx={74} cy={44} r={14} {...paint(C.lilac)} />
      <Crown x={74} y={33} s={4.2} />
      <Ball cx={48} cy={60} r={23} tone={C.lilac}>
        <Crown x={48} y={41} s={6} />
        <Highlight cx={38} cy={52} rx={7} ry={3.5} rot={-35} />
      </Ball>
    </g>
  ),
  strawberry: () => <StrawberryBody />,
  mango: () => (
    <g>
      <path d="M 36 28 L 32 18" {...line(C.brown, 4)} />
      <Leaf x={33} y={20} rot={-45} len={18} w={8} tone={C.green} />
      <g transform="rotate(-22 48 54)">
        <ellipse cx={48} cy={54} rx={39} ry={29} fill={C.butter.base} stroke="none" />
        <ellipse cx={60} cy={50} rx={16} ry={13} fill={C.peach.base} stroke="none" />
        <Shade d={ellipsePath(48, 54, 39, 29)} cx={48} cy={54} r={39} tone={C.butter} />
        <ellipse cx={48} cy={54} rx={39} ry={29} fill="none" stroke={C.butter.deep} />
        <Highlight cx={28} cy={44} rx={10} ry={5} rot={-20} />
      </g>
    </g>
  ),
  grape: () => (
    <g>
      <path d="M 48 30 L 48 12" {...line(C.brown, 4)} />
      <Leaf x={48} y={16} rot={-30} len={20} w={9} tone={C.green} />
      {[
        [34, 76],
        [62, 76],
        [22, 54],
        [48, 58],
        [74, 54],
        [35, 36],
        [61, 36],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={15} {...paint(C.lilac)} />
      ))}
      <Highlight cx={29} cy={30} rx={5.5} ry={2.8} rot={-35} />
    </g>
  ),
  peach: () => (
    <g>
      <StemLeaf x={48} y={22} len={12} leafLen={20} curve={2} />
      <Ball cx={48} cy={56} r={34} tone={C.peach}>
        <path d="M 48 22 C 36 36 36 76 48 90" {...line(C.peach, 3)} opacity={0.55} />
        <Highlight cx={32} cy={40} rx={10} ry={5} rot={-35} />
      </Ball>
    </g>
  ),
  watermelon: () => <HalfSlice rind={C.mint} pith={C.cream} flesh={C.berry} y={26} />,
  plum: () => (
    <g>
      <StemLeaf x={48} y={24} len={12} leafLen={20} curve={2} />
      <Ball cx={48} cy={56} r={32} tone={C.lilac}>
        <path d="M 48 24 C 39 38 39 70 48 86" {...line(C.lilac, 3)} opacity={0.55} />
        <Highlight cx={33} cy={42} rx={8} ry={4} rot={-35} />
      </Ball>
    </g>
  ),
  apricot: () => (
    <g>
      <StemLeaf x={48} y={29} len={10} leafLen={18} curve={2} />
      <Ball cx={48} cy={56} r={27} tone={C.peach}>
        <path d="M 48 29 C 40 42 40 68 48 83" {...line(C.peach, 3)} opacity={0.55} />
        <Highlight cx={35} cy={46} rx={7} ry={3.5} rot={-35} />
      </Ball>
    </g>
  ),
  kiwi: () => (
    <g>
      <circle cx={48} cy={52} r={38} {...paint(C.brown)} />
      <circle cx={48} cy={52} r={35} fill={C.lime.base} stroke="none" />
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i * 45 * Math.PI) / 180;
        return <path key={i} d={`M ${48 + Math.cos(a) * 14} ${52 + Math.sin(a) * 14} L ${48 + Math.cos(a) * 31} ${52 + Math.sin(a) * 31}`} stroke={C.cream.base} strokeWidth={3.5} fill="none" strokeLinecap="round" />;
      })}
      <circle cx={48} cy={52} r={12} fill={C.cream.base} stroke={C.cream.deep} strokeWidth={2.5} />
      {Array.from({ length: 8 }, (_, i) => {
        const a = ((i * 45 + 22.5) * Math.PI) / 180;
        return <circle key={i} cx={48 + Math.cos(a) * 20} cy={52 + Math.sin(a) * 20} r={2.4} fill={PUPIL} stroke="none" />;
      })}
      <Highlight cx={34} cy={34} rx={8} ry={4} rot={-35} />
    </g>
  ),
  cherry: () => (
    <g>
      <path d="M 32 52 C 34 34 44 22 54 16 M 64 58 C 60 40 58 28 54 16" {...line(C.brown, 4)} />
      <Leaf x={54} y={16} rot={-30} len={20} w={9} tone={C.green} />
      <Ball cx={32} cy={66} r={19} tone={C.berry}>
        <Highlight cx={26} cy={59} rx={5} ry={2.6} rot={-35} />
      </Ball>
      <Ball cx={66} cy={70} r={19} tone={C.berry}>
        <Highlight cx={60} cy={63} rx={5} ry={2.6} rot={-35} />
      </Ball>
    </g>
  ),
  "orange-mandarin": () => (
    <g>
      <Leaf x={50} y={26} rot={-35} len={22} w={9} tone={C.green} />
      <Ball cx={48} cy={54} r={35} tone={C.peach}>
        <path d="M 44 21 L 52 21" stroke={C.peach.deep} strokeWidth={5} strokeLinecap="round" fill="none" />
        <Highlight cx={31} cy={38} rx={10} ry={5} rot={-35} />
      </Ball>
    </g>
  ),
  pineapple: () => {
    const d = ellipsePath(48, 60, 29, 31);
    return (
      <g>
        <Leaf x={48} y={32} rot={-150} len={22} w={8} tone={C.green} vein={false} />
        <Leaf x={48} y={32} rot={-110} len={28} w={8} tone={C.mint} vein={false} />
        <Leaf x={48} y={32} rot={-70} len={28} w={8} tone={C.mint} vein={false} />
        <Leaf x={48} y={32} rot={-30} len={22} w={8} tone={C.green} vein={false} />
        <path d={d} {...paint(C.butter)} />
        <Shade d={d} cx={48} cy={60} r={31} tone={C.butter} />
        <path d="M 28 44 L 68 76 M 24 58 L 56 86 M 40 34 L 74 60 M 68 44 L 28 76 M 72 58 L 40 86 M 56 34 L 22 60" {...line(C.peach, 2.6)} opacity={0.5} />
        <Highlight cx={34} cy={44} rx={7} ry={3.5} rot={-35} />
      </g>
    );
  },
  cantaloupe: () => (
    <g>
      <HalfSlice rind={C.mint} pith={C.cream} flesh={C.peach} seeds={false} y={26} />
      <ellipse cx={48} cy={48} rx={12} ry={9} fill={C.cream.base} stroke="none" />
      <Grains pts={[[43, 47], [52, 46], [48, 52]]} r={2.4} fill={PUPIL} opacity={0.9} />
    </g>
  ),
  "dried-fruit": () => (
    <g>
      <path d="M 36 24 L 34 14" {...line(C.chocolate, 4)} />
      <ellipse cx={36} cy={56} rx={18} ry={34} {...paint(C.brown)} />
      <Shade d={ellipsePath(36, 56, 18, 34)} cx={36} cy={56} r={34} tone={C.brown} k={-0.1} />
      <path d="M 28 36 C 26 50 26 66 28 76 M 42 34 C 45 50 45 66 42 78" {...line(C.brown, 3)} opacity={0.7} />
      <ellipse cx={70} cy={66} rx={13} ry={16} {...paint(C.chocolate)} />
      <Highlight cx={30} cy={40} rx={3.5} ry={9} rot={15} />
      <Highlight cx={65} cy={59} rx={3} ry={2} rot={-35} />
    </g>
  ),
  "coconut-flesh": () => (
    <g>
      <circle cx={48} cy={52} r={38} {...paint(C.chocolate)} />
      <circle cx={48} cy={52} r={31} fill={C.cream.base} stroke="none" />
      <circle cx={48} cy={52} r={22} fill="#FFFFFF" stroke={C.cream.deep} strokeWidth={2.5} />
      <Highlight cx={34} cy={36} rx={8} ry={4} rot={-35} />
    </g>
  ),
  "mixed-berries": () => (
    <g>
      <g transform="translate(-7.4 14.3) scale(0.78)">
        <StrawberryBody face={false} />
      </g>
      <circle cx={66} cy={36} r={17} {...paint(C.lilac)} />
      <Crown x={66} y={22} s={5} />
      <circle cx={60} cy={72} r={10} {...paint(C.berry)} />
      <circle cx={74} cy={70} r={10} {...paint(C.berry)} />
      <circle cx={66} cy={84} r={10} {...paint(C.berry)} />
      <Highlight cx={60} cy={29} rx={5} ry={2.6} rot={-35} />
    </g>
  ),

  /* ======================= Meat & poultry ======================= */
  chicken: () => <Drumstick meat={C.tan} skin={C.brown} />,
  turkey: () => <Drumstick meat={C.pink} skin={C.brown} />,
  beef: () => <Steak tone={C.berry} />,
  pork: () => <Chop tone={C.pink} rind={C.cream} />,
  lamb: () => <Chop tone={C.berry} rind={C.cream} />,
  "liver-chicken": () => {
    const d = "M 10 52 C 8 32 28 18 48 26 C 58 16 82 20 86 38 C 94 50 86 68 70 70 C 62 82 36 84 26 72 C 14 74 8 64 10 52 Z";
    return (
      <g>
        <path d={d} {...paint(C.chocolate)} />
        <Shade d={d} cx={48} cy={52} r={40} tone={C.chocolate} />
        <path d="M 48 28 C 46 44 52 60 48 76" stroke="#9A6240" strokeWidth={3.5} fill="none" strokeLinecap="round" opacity={0.85} />
        <Highlight cx={30} cy={40} rx={7} ry={3.5} rot={-35} />
      </g>
    );
  },

  /* ======================= Fish & seafood ======================= */
  salmon: () => (
    <Fish tone={C.salmon} fin={C.pink}>
      <path d="M 27 48 C 32 54 32 62 27 68 M 40 40 C 45 50 45 64 40 76 M 54 34 C 59 46 59 68 54 80" stroke="#FFFFFF" strokeWidth={4} fill="none" opacity={0.8} strokeLinecap="round" />
    </Fish>
  ),
  cod: () => <Fish tone={C.cream} fin={C.sky} />,
  sardines: () => (
    <g>
      <g transform="translate(29 22.7) scale(0.58) translate(7 -22)">
        <Fish tone={C.sky} fin={C.lilac}>
          <path d="M 30 48 C 36 54 36 60 30 66" stroke="#FFFFFF" strokeWidth={3} fill="none" opacity={0.85} strokeLinecap="round" />
        </Fish>
      </g>
      <g transform="translate(29 22.7) scale(0.58) translate(-7 22)">
        <Fish tone={C.sky} fin={C.lilac}>
          <path d="M 30 48 C 36 54 36 60 30 66" stroke="#FFFFFF" strokeWidth={3} fill="none" opacity={0.85} strokeLinecap="round" />
        </Fish>
      </g>
    </g>
  ),
  "light-tuna-canned": () => (
    <Can tone={C.sky}>
      <g transform="translate(25.1 3.4) scale(0.46)">
        <Fish tone={C.white} fin={C.sky} />
      </g>
    </Can>
  ),
  trout: () => (
    <Fish tone={C.salmon} fin={C.peach}>
      <Grains pts={[[30, 50], [44, 60], [34, 66], [52, 46], [58, 66]]} r={2.8} fill={C.brown.deep} opacity={0.8} />
    </Fish>
  ),
  "plaice-flounder": () => (
    <Fish tone={C.cream} fin={C.sky}>
      <Grains pts={[[30, 50], [44, 62], [36, 68], [52, 44], [60, 62]]} r={3.2} fill={C.brown.deep} opacity={0.85} />
    </Fish>
  ),
  shrimp: () => {
    const d = "M 26 22 C 58 8 92 32 82 60 C 76 80 50 90 34 76 C 29 71 32 64 37 64 C 50 74 66 68 70 54 C 74 38 58 24 40 32 C 33 35 27 30 26 22 Z";
    return (
      <g>
        <path d="M 26 22 L 8 10 L 14 24 L 6 34 L 26 32 Z" {...paint(C.peach)} />
        <path d={d} {...paint(C.peach)} />
        <Shade d={d} cx={54} cy={50} r={34} tone={C.peach} />
        <path d="M 50 18 C 52 26 52 32 49 38 M 64 24 C 62 32 59 38 54 44 M 74 36 C 69 42 64 46 58 50" {...line(C.peach, 3)} opacity={0.6} />
        <path d="M 48 80 L 46 90 M 58 82 L 58 92 M 68 78 L 70 88" {...line(C.peach, 3.5)} />
        <path d="M 40 30 L 40 26" stroke={C.brown.deep} strokeWidth={2.4} fill="none" strokeLinecap="round" />
        <Highlight cx={70} cy={36} rx={7} ry={3.5} rot={40} />
      </g>
    );
  },

  /* ======================= Egg ======================= */
  egg: () => {
    const d = "M 48 8 C 64 8 78 34 78 58 A 30 28 0 0 1 18 58 C 18 34 32 8 48 8 Z";
    return (
      <g>
        <path d={d} {...paint(C.cream)} />
        <Shade d={d} cx={48} cy={52} r={34} tone={C.cream} opacity={0.5} />
        <ArtFace cx={48} cy={54} tone={C.cream} gap={14} />
        <Highlight cx={36} cy={30} rx={7} ry={4} rot={-40} />
      </g>
    );
  },

  /* ======================= Dairy ======================= */
  "yogurt-whole": () => <YogurtCup tone={C.sky} />,
  "greek-yogurt": () => <YogurtCup tone={C.mint} />,
  "cheese-cheddar": () => <CheeseWedge tone={C.peach} />,
  parmesan: () => <CheeseWedge tone={C.butter} />,
  "milk-cows": () => (
    <Bottle tone={C.sky} fill={C.white} label={C.sky}>
      <path d="M 42 73 c 4 -5 11 -1 8 4 c -3 5 -10 2 -8 -4 Z" fill="#FFFFFF" stroke="none" />
    </Bottle>
  ),
  ricotta: () => <Tub tone={C.lilac} />,
  "cottage-cheese": () => <Tub tone={C.sky} />,
  "cream-cheese": () => <Tub tone={C.pink} />,
  mascarpone: () => <Tub tone={C.berry} />,
  butter: () => (
    <g>
      <path d="M 10 40 L 28 22 L 78 22 L 60 40 Z" fill={C.cream.base} stroke={C.butter.deep} />
      <path d="M 60 40 L 78 22 L 78 60 Q 78 68 70 68 L 60 80 Z" fill={C.butter.base} stroke={C.butter.deep} />
      <path d="M 60 40 L 78 22 L 78 60 Q 78 68 70 68 L 60 80 Z" fill={C.butter.deep} opacity={0.3} stroke="none" />
      <path d="M 10 40 L 60 40 L 60 80 L 18 80 Q 10 80 10 72 Z" fill={C.butter.base} stroke={C.butter.deep} />
      <Highlight cx={22} cy={50} rx={6} ry={3} rot={-10} />
    </g>
  ),

  /* ======================= Legumes ======================= */
  lentils: () => (
    <Bowl tone={C.cream} food={C.peach}>
      <Grains pts={[[36, 44], [46, 41], [56, 44], [42, 49], [52, 49], [60, 49]]} r={2.9} fill={C.peach.deep} opacity={0.55} />
    </Bowl>
  ),
  chickpeas: () => (
    <g>
      <Chickpea x={32} y={66} rot={-20} tone={C.butter} />
      <Chickpea x={64} y={66} rot={25} tone={C.butter} />
      <Chickpea x={48} y={40} rot={5} tone={C.butter} />
    </g>
  ),
  "black-beans": () => (
    <g>
      <Bean x={32} y={66} rot={-20} tone={C.chocolate} />
      <Bean x={64} y={66} rot={20} tone={C.chocolate} />
      <Bean x={48} y={40} rot={0} tone={C.chocolate} />
    </g>
  ),
  "white-beans": () => (
    <g>
      <Bean x={32} y={66} rot={-20} tone={C.cream} />
      <Bean x={64} y={66} rot={20} tone={C.cream} />
      <Bean x={48} y={40} rot={0} tone={C.cream} />
    </g>
  ),
  tofu: () => (
    <g>
      <path d="M 16 38 L 48 22 L 80 38 L 48 54 Z" fill="#FFFFFF" stroke={C.cream.deep} />
      <path d="M 16 38 L 48 54 L 48 88 L 16 72 Z" fill={C.cream.base} stroke={C.cream.deep} />
      <path d="M 48 54 L 80 38 L 80 72 L 48 88 Z" fill={C.cream.base} stroke={C.cream.deep} />
      <path d="M 48 54 L 80 38 L 80 72 L 48 88 Z" fill={C.cream.deep} opacity={0.35} stroke="none" />
      <Leaf x={48} y={28} rot={-25} len={16} w={7} tone={C.green} vein={false} />
      <Highlight cx={38} cy={32} rx={5} ry={2.5} rot={-20} />
    </g>
  ),
  edamame: () => (
    <g>
      <path d="M 10 40 C 18 70 56 90 86 64 C 80 46 40 28 10 40 Z" {...paint(C.green)} />
      <path d="M 30 48 C 36 60 44 68 54 72 M 48 42 C 54 54 62 62 72 66" {...line(C.green, 3)} opacity={0.6} />
      <path d="M 10 40 L 4 34" {...line(C.green, 4)} />
      <Highlight cx={26} cy={46} rx={7} ry={3.5} rot={20} />
    </g>
  ),
  "split-peas": () => (
    <Bowl tone={C.mint} food={C.butter}>
      <Grains pts={[[36, 44], [48, 41], [60, 44], [42, 50], [54, 50]]} r={3.2} fill={C.butter.deep} opacity={0.5} />
    </Bowl>
  ),

  /* ======================= Nuts & seeds ======================= */
  "peanut-butter": () => (
    <Jar tone={C.brown} fill={C.tan}>
      <path d="M 42 66 C 36 62 38 54 44 56 C 44 50 54 50 54 56 C 60 54 62 62 56 66 C 52 69 46 69 42 66 Z" {...paint(C.brown)} strokeWidth={2.2} />
    </Jar>
  ),
  "almond-butter": () => (
    <Jar tone={C.lilac} fill={C.cream}>
      <path d="M 48 49 C 57 54 57 65 48 68 C 39 65 39 54 48 49 Z" {...paint(C.brown)} strokeWidth={2.2} />
    </Jar>
  ),
  tahini: () => (
    <Jar tone={C.pink} fill={C.cream}>
      {[
        [42, 59, -30],
        [48, 56, 20],
        [54, 59, -10],
      ].map(([x, y, rot]) => (
        <ellipse key={x} cx={x} cy={y} rx={2.8} ry={1.8} fill={PUPIL} stroke="none" transform={`rotate(${rot} ${x} ${y})`} />
      ))}
    </Jar>
  ),
  "cashew-butter": () => (
    <Jar tone={C.butter} fill={C.cream}>
      <path d="M 40 65 C 35 56 44 47 55 51 C 63 54 63 64 56 66 C 60 60 54 53 48 55 C 43 57 42 62 45 66 Z" {...paint(C.brown)} strokeWidth={2.2} />
    </Jar>
  ),
  "sunflower-butter": () => (
    <Jar tone={C.sky} fill={C.butter}>
      <Star cx={48} cy={58} r={8.5} tone={C.butter} inner={0.55} />
      <circle cx={48} cy={58} r={3.2} fill={C.chocolate.base} stroke="none" />
    </Jar>
  ),
  chia: () => (
    <Bowl cx={48} top={56} w={52} h={24} tone={C.sky} food={C.cream} spoon>
      <Grains pts={[[40, 49], [46, 47], [52, 49], [44, 52], [50, 52]]} r={2.2} fill={PUPIL} opacity={0.85} />
    </Bowl>
  ),
  flaxseed: () => (
    <Bowl cx={48} top={56} w={52} h={24} tone={C.mint} food={C.butter}>
      <Grains pts={[[40, 48], [47, 47], [54, 48], [43, 51], [51, 51], [58, 51]]} r={2.5} fill={C.butter.deep} opacity={0.6} />
    </Bowl>
  ),
  "hemp-seeds": () => (
    <Bowl cx={48} top={56} w={52} h={24} tone={C.mint} food={C.lime}>
      <Grains pts={[[40, 48], [47, 47], [54, 48], [43, 51], [51, 51], [58, 51]]} r={2.5} fill={C.green.deep} opacity={0.75} />
    </Bowl>
  ),
  "pumpkin-seeds": () => (
    <g>
      <Seed x={30} y={42} rot={-30} tone={C.mint} />
      <Seed x={66} y={46} rot={30} tone={C.mint} />
      <Seed x={48} y={68} rot={0} tone={C.mint} />
    </g>
  ),
  walnut: () => {
    const d = "M 48 16 C 74 16 88 38 86 58 C 84 80 66 90 48 90 C 30 90 12 80 10 58 C 8 38 22 16 48 16 Z";
    return (
      <g>
        <path d={d} {...paint(C.tan)} />
        <Shade d={d} cx={48} cy={54} r={38} tone={C.tan} />
        <path d="M 48 18 C 36 34 60 46 48 60 C 36 74 58 80 48 88" stroke={C.chocolate.base} strokeWidth={3.5} fill="none" strokeLinecap="round" />
        <path d="M 24 32 C 32 44 20 56 28 70 M 72 32 C 64 44 76 56 68 70" {...line(C.chocolate, 3)} opacity={0.7} />
        <Highlight cx={26} cy={36} rx={7} ry={3.5} rot={-35} />
      </g>
    );
  },

  /* ======================= Fats & oils ======================= */
  "olive-oil": () => (
    <Bottle tone={C.green} fill={C.butter} label={C.white}>
      <circle cx={43} cy={73} r={4.5} {...paint(C.green)} strokeWidth={2} />
      <circle cx={53} cy={73} r={4.5} {...paint(C.green)} strokeWidth={2} />
    </Bottle>
  ),
  "avocado-oil": () => (
    <Bottle tone={C.brown} fill={C.lime} label={C.white}>
      <circle cx={48} cy={73} r={6} {...paint(C.lime)} strokeWidth={2} />
      <circle cx={48} cy={73} r={2.6} fill={C.brown.base} stroke="none" />
    </Bottle>
  ),
  "coconut-milk": () => (
    <Can tone={C.lilac}>
      <circle cx={48} cy={57} r={8} fill="#FFFFFF" stroke={C.lilac.deep} strokeWidth={2.2} />
      <circle cx={48} cy={57} r={3.5} fill={C.cream.base} stroke="none" />
    </Can>
  ),

  /* ======================= Herbs & spices ======================= */
  dill: () => (
    <g>
      <path d="M 48 90 L 48 22" {...line(C.green, 4)} />
      <path d="M 48 64 L 24 46 M 48 64 L 72 46 M 48 46 L 32 28 M 48 46 L 64 28 M 48 28 L 38 14 M 48 28 L 58 14" stroke={C.mint.base} strokeWidth={5} fill="none" strokeLinecap="round" />
      {[
        [24, 46],
        [72, 46],
        [32, 28],
        [64, 28],
        [38, 14],
        [58, 14],
        [48, 22],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={3.6} fill={C.mint.base} stroke={C.mint.deep} strokeWidth={2} />
      ))}
    </g>
  ),
  oregano: () => (
    <Sprig
      leaves={[
        [47, 70, -160, 16],
        [47, 58, -20, 16],
        [48, 48, -160, 16],
        [48, 36, -20, 16],
        [49, 28, -120, 16],
        [49, 20, -60, 16],
      ]}
    />
  ),
  thyme: () => (
    <Sprig
      leaves={[
        [47, 74, -160, 11],
        [47, 64, -20, 11],
        [47, 54, -160, 11],
        [48, 44, -20, 11],
        [48, 34, -160, 11],
        [49, 26, -20, 11],
        [49, 18, -90, 11],
      ]}
    />
  ),
  rosemary: () => (
    <Sprig
      needle
      leaves={[
        [47, 74, -165, 20],
        [47, 64, -15, 20],
        [48, 54, -165, 20],
        [48, 44, -15, 20],
        [49, 34, -160, 20],
        [49, 24, -20, 20],
        [49, 18, -90, 16],
      ]}
    />
  ),
  basil: () => (
    <Sprig
      leaves={[
        [47, 72, -150, 34],
        [47, 72, -30, 34],
        [48, 46, -110, 32],
        [48, 46, -70, 32],
      ]}
    />
  ),
  ginger: () => {
    const d = "M 10 54 C 6 38 22 26 40 32 C 48 20 66 22 70 36 C 84 38 88 54 76 60 C 80 72 66 82 56 72 C 46 82 24 78 22 66 C 12 66 8 60 10 54 Z";
    return (
      <g>
        <path d={d} {...paint(C.tan)} />
        <Shade d={d} cx={48} cy={54} r={40} tone={C.tan} />
        <path d="M 30 44 q 4 3 2 8 M 54 44 q 4 3 2 8" {...line(C.tan, 2.6)} opacity={0.6} />
        <Highlight cx={28} cy={42} rx={7} ry={3.5} rot={-30} />
      </g>
    );
  },
  turmeric: () => (
    <Jar top={38} w={58} h={46} tone={C.peach} fill={C.butter}>
      <path d="M 40 60 C 42 54 52 53 54 58 C 58 57 60 62 56 64 C 52 67 42 66 40 60 Z" {...paint(C.peach)} strokeWidth={2} />
    </Jar>
  ),
  "mild-curry-powder": () => (
    <Jar top={38} w={58} h={46} tone={C.butter} fill={C.peach}>
      <Grains pts={[[42, 59], [48, 56], [54, 59], [45, 62], [51, 62]]} r={2.4} fill={C.butter.deep} opacity={0.8} />
    </Jar>
  ),
  nutmeg: () => (
    <Jar top={38} w={58} h={46} tone={C.brown} fill={C.tan}>
      <ellipse cx={48} cy={59} rx={6} ry={5} {...paint(C.brown)} strokeWidth={2} />
    </Jar>
  ),
  "vanilla-bean-powder": () => (
    <Jar top={38} w={58} h={46} tone={C.brown} fill={C.cream}>
      <path d="M 39 64 L 57 55" stroke={C.chocolate.deep} strokeWidth={4.5} strokeLinecap="round" fill="none" />
    </Jar>
  ),
  "mild-paprika": () => (
    <Jar top={38} w={58} h={46} tone={C.berry} fill={C.berry}>
      <Grains pts={[[42, 59], [48, 56], [54, 59], [45, 62], [51, 62]]} r={2.4} fill={C.berry.deep} opacity={0.6} />
    </Jar>
  ),
  cinnamon: () => (
    <g>
      <rect x={20} y={24} width={18} height={60} rx={9} {...paint(C.brown)} transform="rotate(-12 29 54)" />
      <rect x={44} y={26} width={18} height={60} rx={9} {...paint(C.tan)} transform="rotate(8 53 56)" />
      <path d="M 52 36 L 57 72" {...line(C.tan, 2.6)} opacity={0.6} transform="rotate(8 53 56)" />
      <Highlight cx={26} cy={34} rx={2.5} ry={8} rot={-12} />
    </g>
  ),
  garlic: () => {
    const d = "M 48 86 C 26 86 10 72 12 54 C 14 40 28 34 34 22 C 38 12 44 20 48 20 C 52 20 58 12 62 22 C 68 34 82 40 84 54 C 86 72 70 86 48 86 Z";
    return (
      <g>
        <path d={d} {...paint(C.cream)} />
        <Shade d={d} cx={48} cy={54} r={38} tone={C.cream} opacity={0.45} />
        <path d="M 38 32 C 32 48 32 70 38 82 M 58 32 C 64 48 64 70 58 82" {...line(C.cream, 2.6)} opacity={0.6} />
        <path d="M 48 20 L 48 8" {...line(C.green, 3.5)} />
        <Highlight cx={26} cy={50} rx={4} ry={8} rot={15} />
      </g>
    );
  },

  /* ======================= Pantry ======================= */
  "tomato-passata": () => (
    <Jar tone={C.berry} fill={C.berry}>
      <circle cx={48} cy={59} r={7} {...paint(C.berry)} strokeWidth={2} />
      <Star cx={48} cy={53} r={4.5} tone={C.green} solid />
    </Jar>
  ),
  applesauce: () => (
    <Jar tone={C.peach} fill={C.cream}>
      <circle cx={48} cy={59} r={7} {...paint(C.peach)} strokeWidth={2} />
      <Leaf x={49} y={52} rot={-40} len={10} w={4.5} tone={C.green} vein={false} />
    </Jar>
  ),
  "veg-stock-low-sodium": () => (
    <Can tone={C.mint}>
      <path d="M 38 68 L 56 44" stroke={C.peach.base} strokeWidth={8} strokeLinecap="round" fill="none" />
      <path d="M 38 68 L 56 44" stroke={C.peach.deep} strokeWidth={1.6} strokeLinecap="round" fill="none" opacity={0.5} />
      <Leaf x={56} y={44} rot={-60} len={14} w={6} tone={C.green} vein={false} />
    </Can>
  ),
  salt: () => (
    <g>
      <path d="M 32 40 L 32 78 Q 32 86 40 86 L 56 86 Q 64 86 64 78 L 64 40 Z" {...paint(C.cream)} />
      <path d="M 32 40 L 40 20 L 56 20 L 64 40 Z" {...paint(C.sky)} />
      <Grains pts={[[43, 31], [53, 31], [48, 36]]} r={2.2} fill={PUPIL} opacity={0.85} />
      <Highlight cx={37} cy={54} rx={3} ry={8} rot={0} />
    </g>
  ),
  sugar: () => (
    <g>
      <path d="M 22 48 L 36 34 L 70 34 L 56 48 Z" fill="#FFFFFF" stroke={C.cream.deep} />
      <path d="M 56 48 L 70 34 L 70 66 L 56 80 Z" fill={C.cream.base} stroke={C.cream.deep} />
      <path d="M 56 48 L 70 34 L 70 66 L 56 80 Z" fill={C.cream.deep} opacity={0.35} stroke="none" />
      <path d="M 22 48 L 56 48 L 56 80 L 22 80 Z" fill="#FFFFFF" stroke={C.cream.deep} />
      <Highlight cx={32} cy={58} rx={6} ry={3} rot={-10} />
    </g>
  ),
  "vanilla-extract": () => (
    <Bottle w={30} h={46} tone={C.chocolate} fill={C.chocolate} label={C.cream}>
      <path d="M 43 72 L 53 67" stroke={C.chocolate.deep} strokeWidth={3} strokeLinecap="round" fill="none" />
    </Bottle>
  ),
  "rice-cakes": () => (
    <g>
      <ellipse cx={42} cy={68} rx={28} ry={12} fill={C.cream.base} stroke={C.tan.deep} />
      <ellipse cx={54} cy={46} rx={28} ry={12} fill={C.cream.base} stroke={C.tan.deep} />
      <Grains pts={[[46, 44], [58, 43], [64, 49]]} r={2.5} fill={C.cream.deep} opacity={0.6} />
      <Highlight cx={40} cy={43} rx={7} ry={3} rot={-15} />
    </g>
  ),
};
