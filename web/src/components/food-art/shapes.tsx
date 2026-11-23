import type { ReactNode } from "react";
import { P, INK, Highlight, Eye } from "./primitives";

/* ------------------------------------------------------------------ */
/* Tableware                                                           */
/* ------------------------------------------------------------------ */

export interface BowlProps {
  cx?: number;
  /** y of the rim (the lip). */
  top?: number;
  w?: number;
  h?: number;
  fill: string;
  food: string;
  /** Pattern drawn on the mound (dots, flakes, stars…). */
  children?: ReactNode;
  spoon?: boolean;
}

/**
 * A bowl seen in three-quarter view: the food fills the rim ellipse and
 * rises in a mound; the body hangs below the front lip.
 */
export function Bowl({ cx = 48, top = 50, w = 60, h = 28, fill, food, children, spoon }: BowlProps) {
  const l = cx - w / 2;
  const r = cx + w / 2;
  const ry = w * 0.13;
  const bottom = top + h;
  const foodTop = top - h * 0.45;
  const mound = `M ${l + 2} ${top} C ${l + 10} ${foodTop + 3} ${cx - 14} ${foodTop - 5} ${cx} ${foodTop} C ${cx + 14} ${foodTop - 5} ${r - 10} ${foodTop + 3} ${r - 2} ${top}`;
  return (
    <g>
      <ellipse cx={cx} cy={top} rx={w / 2} ry={ry} fill={food} stroke="none" />
      <path d={`${mound} Z`} fill={food} stroke="none" />
      {children}
      <path d={mound} fill="none" />
      <path
        d={`M ${l} ${top} A ${w / 2} ${ry} 0 0 0 ${r} ${top} C ${r} ${top + h * 0.78} ${cx + w * 0.3} ${bottom} ${cx} ${bottom} C ${cx - w * 0.3} ${bottom} ${l} ${top + h * 0.78} ${l} ${top} Z`}
        fill={fill}
      />
      <Highlight cx={l + 11} cy={top + 11} rx={4.5} ry={2.6} rot={-50} />
      {spoon ? <Spoon x={cx + 17} y={top - 7} angle={-62} len={24} /> : null}
    </g>
  );
}

/** A spoon resting in a bowl; (x, y) is the centre of its bowl, the handle runs along `angle`. */
export function Spoon({ x, y, angle = -60, len = 24 }: { x: number; y: number; angle?: number; len?: number }) {
  const rad = (angle * Math.PI) / 180;
  const hx = x + Math.cos(rad) * 9;
  const hy = y + Math.sin(rad) * 9;
  const ex = x + Math.cos(rad) * len;
  const ey = y + Math.sin(rad) * len;
  return (
    <g>
      <path d={`M ${hx} ${hy} L ${ex} ${ey}`} stroke={INK} strokeWidth={5} />
      <path d={`M ${hx} ${hy} L ${ex} ${ey}`} stroke={P.paper} strokeWidth={1.6} />
      <ellipse cx={x} cy={y} rx={5.5} ry={7} transform={`rotate(${angle + 90} ${x} ${y})`} fill={P.paper} />
      <ellipse cx={x} cy={y} rx={3} ry={4.2} transform={`rotate(${angle + 90} ${x} ${y})`} fill={P.creamDeep} stroke="none" />
    </g>
  );
}

export interface JarProps {
  cx?: number;
  top?: number;
  w?: number;
  h?: number;
  /** Jar glass / body colour (usually paper). */
  glass?: string;
  fill: string;
  lid: string;
  label: string;
  /** Glyph drawn on the label. */
  children?: ReactNode;
}

/** A pantry jar: lid, glass body, contents, label band. */
export function Jar({ cx = 48, top = 36, w = 48, h = 44, glass = P.paper, fill, lid, label, children }: JarProps) {
  const l = cx - w / 2;
  const labelY = top + h * 0.34;
  const labelH = h * 0.3;
  return (
    <g>
      <rect x={l - 3} y={top - 11} width={w + 6} height={14} rx={5} fill={lid} />
      <rect x={l} y={top} width={w} height={h} rx={10} fill={glass} />
      <rect x={l + 4} y={top + 4} width={w - 8} height={h - 9} rx={7} fill={fill} stroke="none" />
      <rect x={l + 4} y={labelY} width={w - 8} height={labelH} rx={5} fill={label} stroke="none" />
      {children}
      <Highlight cx={l + 9} cy={top + 14} rx={2.5} ry={7} rot={0} />
    </g>
  );
}

export interface BottleProps {
  cx?: number;
  base?: number;
  w?: number;
  h?: number;
  fill: string;
  cap: string;
  label: string;
  children?: ReactNode;
}

/** A milk/oil bottle with a cap and a label. */
export function Bottle({ cx = 48, base = 82, w = 32, h = 50, fill, cap, label, children }: BottleProps) {
  const l = cx - w / 2;
  const r = cx + w / 2;
  const top = base - h;
  const shoulder = top + 24;
  const d =
    `M ${cx - 7} ${top} L ${cx - 7} ${top + 10} C ${cx - 7} ${top + 15} ${l} ${shoulder - 6} ${l} ${shoulder} ` +
    `L ${l} ${base - 8} Q ${l} ${base} ${l + 8} ${base} L ${r - 8} ${base} Q ${r} ${base} ${r} ${base - 8} ` +
    `L ${r} ${shoulder} C ${r} ${shoulder - 6} ${cx + 7} ${top + 15} ${cx + 7} ${top + 10} L ${cx + 7} ${top} Z`;
  return (
    <g>
      <path d={d} fill={fill} />
      <rect x={cx - 9} y={top - 10} width={18} height={12} rx={3} fill={cap} />
      <rect x={l + 4} y={shoulder + 10} width={w - 8} height={16} rx={4} fill={label} stroke="none" />
      {children}
      <Highlight cx={cx - 2} cy={top + 18} rx={2} ry={5} rot={0} />
    </g>
  );
}

export interface CanProps {
  cx?: number;
  top?: number;
  w?: number;
  h?: number;
  label: string;
  children?: ReactNode;
}

/** A tin can (tuna, coconut milk). */
export function Can({ cx = 48, top = 28, w = 50, h = 46, label, children }: CanProps) {
  const l = cx - w / 2;
  const r = cx + w / 2;
  const ry = w * 0.17;
  const labelY = top + ry + h * 0.22;
  const labelH = h * 0.5;
  return (
    <g>
      <path d={`M ${l} ${top} L ${l} ${top + h} A ${w / 2} ${ry} 0 0 0 ${r} ${top + h} L ${r} ${top}`} fill={P.skySoft} />
      <rect x={l + 1} y={labelY} width={w - 2} height={labelH} fill={label} stroke="none" />
      {children}
      <ellipse cx={cx} cy={top} rx={w / 2} ry={ry} fill={P.sky} />
      <ellipse cx={cx} cy={top} rx={w / 2 - 6} ry={ry - 3} fill={P.paper} stroke="none" />
      <Highlight cx={l + 9} cy={top + h * 0.5} rx={2.5} ry={8} rot={0} />
    </g>
  );
}

export interface TubProps {
  cx?: number;
  top?: number;
  w?: number;
  h?: number;
  tone: string;
  children?: ReactNode;
}

/** A soft-cheese tub (ricotta, cottage cheese, mascarpone…). */
export function Tub({ cx = 48, top = 34, w = 56, h = 42, tone, children }: TubProps) {
  const l = cx - w / 2;
  const r = cx + w / 2;
  const ry = w * 0.15;
  const lidY = top + 6;
  return (
    <g>
      <path d={`M ${l} ${lidY} L ${l + 6} ${top + h} Q ${cx} ${top + h + 7} ${r - 6} ${top + h} L ${r} ${lidY} Z`} fill={P.paper} />
      <rect x={cx - w * 0.3} y={top + h * 0.5} width={w * 0.6} height={h * 0.32} rx={5} fill={tone} stroke="none" />
      {children}
      <ellipse cx={cx} cy={lidY} rx={w / 2} ry={ry} fill={tone} />
      <ellipse cx={cx} cy={lidY} rx={w / 2 - 7} ry={ry - 3} fill={P.paper} opacity={0.45} stroke="none" />
      <Highlight cx={l + 12} cy={top + h * 0.62} rx={4} ry={2.5} rot={-40} />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Protein shapes                                                      */
/* ------------------------------------------------------------------ */

export interface FishProps {
  cx?: number;
  cy?: number;
  fill: string;
  fin: string;
  children?: ReactNode;
}

/** A round fish facing right. */
export function Fish({ cx = 48, cy = 52, fill, fin, children }: FishProps) {
  return (
    <g>
      <path d={`M ${cx - 24} ${cy} L ${cx - 40} ${cy - 14} Q ${cx - 36} ${cy} ${cx - 40} ${cy + 14} Z`} fill={fin} />
      <path d={`M ${cx - 6} ${cy - 26} L ${cx + 2} ${cy - 40} L ${cx + 12} ${cy - 25}`} fill={fin} />
      <path
        d={`M ${cx - 28} ${cy} C ${cx - 28} ${cy - 20} ${cx - 10} ${cy - 28} ${cx + 4} ${cy - 28} C ${cx + 24} ${cy - 28} ${cx + 36} ${cy - 14} ${cx + 36} ${cy} C ${cx + 36} ${cy + 14} ${cx + 24} ${cy + 28} ${cx + 4} ${cy + 28} C ${cx - 10} ${cy + 28} ${cx - 28} ${cy + 20} ${cx - 28} ${cy} Z`}
        fill={fill}
      />
      {children}
      <path d={`M ${cx + 14} ${cy - 12} Q ${cx + 9} ${cy} ${cx + 14} ${cy + 12}`} fill="none" />
      <Eye cx={cx + 23} cy={cy - 7} r={2.6} />
      <Highlight cx={cx - 8} cy={cy - 16} rx={7} ry={3.2} rot={-25} />
    </g>
  );
}

/** A drumstick: meat on the top-left, bone to the bottom-right. */
export function Drumstick({ meat, skin }: { meat: string; skin: string }) {
  return (
    <g>
      <path d="M 60 54 Q 68 58 76 70" stroke={INK} strokeWidth={13} fill="none" />
      <path d="M 60 54 Q 68 58 76 70" stroke={P.paper} strokeWidth={8} fill="none" />
      <path d="M 20 60 C 6 42 18 16 44 18 C 66 20 74 42 62 56 C 50 70 32 76 20 60 Z" fill={meat} />
      <path d="M 24 56 C 14 42 22 26 40 24" stroke={skin} strokeWidth={4} fill="none" opacity={0.8} />
      <Highlight cx={30} cy={36} rx={7} ry={3.5} rot={-40} />
    </g>
  );
}

/** A steak with a fat edge and marbling. */
export function Steak({ fill, fat = P.paper }: { fill: string; fat?: string }) {
  return (
    <g>
      <path
        d="M 14 52 C 12 34 32 22 52 24 C 72 26 86 38 82 54 C 78 70 56 78 38 74 C 22 70 16 66 14 52 Z"
        fill={fill}
      />
      <path d="M 18 62 C 30 74 56 78 80 58" stroke={fat} strokeWidth={4} fill="none" />
      <path d="M 34 44 q 6 -6 12 0 t 12 0" stroke={fat} strokeWidth={2.2} fill="none" />
      <Highlight cx={34} cy={34} rx={6} ry={3} rot={-30} />
    </g>
  );
}

/** A chop / fillet with a bone to the right. */
export function Chop({ fill }: { fill: string }) {
  return (
    <g>
      <path d="M 62 56 L 82 68" stroke={INK} strokeWidth={12} fill="none" />
      <path d="M 62 56 L 82 68" stroke={P.paper} strokeWidth={7} fill="none" />
      <ellipse cx={42} cy={52} rx={27} ry={22} fill={fill} />
      <path d="M 24 40 C 30 32 42 30 52 34" stroke={P.peach} strokeWidth={3.5} fill="none" opacity={0.8} />
      <Highlight cx={30} cy={44} rx={6} ry={3} rot={-30} />
    </g>
  );
}

/** A cheese wedge with three holes. */
export function CheeseWedge({ fill = P.butter }: { fill?: string }) {
  return (
    <g>
      <path d="M 14 72 Q 14 80 22 80 L 76 80 Q 84 80 84 72 L 84 62 L 30 30 Q 22 26 20 34 Z" fill={fill} />
      <circle cx={44} cy={68} r={4} fill={P.butterDeep} opacity={0.35} stroke="none" />
      <circle cx={64} cy={64} r={3} fill={P.butterDeep} opacity={0.35} stroke="none" />
      <circle cx={34} cy={52} r={2.5} fill={P.butterDeep} opacity={0.35} stroke="none" />
      <Highlight cx={28} cy={66} rx={5} ry={2.5} rot={-20} />
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Produce helpers                                                     */
/* ------------------------------------------------------------------ */

/** A kidney bean. */
export function Bean({ x, y, rot = 0, fill, r = 10 }: { x: number; y: number; rot?: number; fill: string; r?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <path d="M 0 -10 C 9 -12 14 -2 9 7 C 4 14 -9 12 -11 3 C -12 -3 -7 -9 0 -10 Z" fill={fill} />
      <path d="M 2 -6 C 6 -5 8 -1 6 3" fill="none" strokeWidth={1.4} opacity={0.4} />
    </g>
  );
}

/** A half-circle fruit slice with rind, pith and flesh. */
export function HalfSlice({
  rind,
  pith = P.paper,
  flesh,
  seeds = true,
  cx = 48,
  y = 36,
}: {
  rind: string;
  pith?: string;
  flesh: string;
  seeds?: boolean;
  cx?: number;
  y?: number;
}) {
  return (
    <g>
      <path d={`M ${cx - 36} ${y} A 36 36 0 0 1 ${cx + 36} ${y} Z`} fill={rind} />
      <path d={`M ${cx - 32} ${y} A 32 32 0 0 1 ${cx + 32} ${y} Z`} fill={pith} stroke="none" />
      <path d={`M ${cx - 29} ${y} A 29 29 0 0 1 ${cx + 29} ${y} Z`} fill={flesh} stroke="none" />
      <path d={`M ${cx - 29} ${y} A 29 29 0 0 1 ${cx + 29} ${y}`} fill="none" opacity={0.35} />
      {seeds ? (
        <>
          <ellipse cx={cx - 12} cy={y + 16} rx={1.6} ry={2.4} fill={INK} stroke="none" />
          <ellipse cx={cx + 4} cy={y + 22} rx={1.6} ry={2.4} fill={INK} stroke="none" />
          <ellipse cx={cx + 16} cy={y + 12} rx={1.6} ry={2.4} fill={INK} stroke="none" />
        </>
      ) : null}
      <Highlight cx={cx - 18} cy={y + 8} rx={5} ry={2.5} rot={-30} />
    </g>
  );
}

/** A herb sprig: a stem with leaves along it. */
export function Sprig({
  leaves,
  needle = false,
}: {
  leaves: Array<[number, number, number, number]>; // x, y, rot, len
  needle?: boolean;
}) {
  return (
    <g>
      <path d="M 48 86 Q 46 56 50 24" fill="none" />
      {leaves.map(([x, y, rot, len], i) =>
        needle ? (
          <path key={i} d={`M ${x} ${y} l ${Math.cos((rot * Math.PI) / 180) * len} ${Math.sin((rot * Math.PI) / 180) * len}`} fill="none" strokeWidth={3.2} stroke={P.mintDeep} />
        ) : (
          <LeafShape key={i} x={x} y={y} rot={rot} len={len} w={len * 0.55} />
        ),
      )}
    </g>
  );
}

function LeafShape({ x, y, rot, len, w }: { x: number; y: number; rot: number; len: number; w: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <path d={`M 0 0 C ${len * 0.3} ${-w * 0.95} ${len * 0.7} ${-w * 0.95} ${len} 0 C ${len * 0.7} ${w * 0.95} ${len * 0.3} ${w * 0.95} 0 0 Z`} fill={P.mint} />
    </g>
  );
}
