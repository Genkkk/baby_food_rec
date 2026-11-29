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
