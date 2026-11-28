/**
 * Display helpers shared by the Foods screens (pure, no React).
 */

/**
 * Split "Peanut butter oatmeal (first peanut taste)" into the name and its
 * parenthetical note, so tight tiles can show the name in full on two lines
 * and the note on its own line instead of cutting mid-word.
 */
export function splitName(name: string): { main: string; note: string | null } {
  const m = name.match(/^(.*?)\s*\(([^)]*)\)\s*(.*)$/);
  if (!m) return { main: name, note: null };
  const main = (m[1] + (m[3] ? " " + m[3] : "")).trim();
  const note = m[2].trim();
  return { main: main || name, note: note ? note.charAt(0).toUpperCase() + note.slice(1) : null };
}

/**
 * Horizontal chip rail: scrolls on phones with a soft fade at the trailing
 * edge (so a clipped chip reads as "more this way"), wraps on md+.
 */
export const CHIP_RAIL =
  "-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 [&::-webkit-scrollbar]:hidden " +
  "max-md:[mask-image:linear-gradient(to_right,transparent_0,black_16px,black_calc(100%-48px),transparent)] " +
  "md:mx-0 md:flex-wrap md:overflow-visible md:px-0";
