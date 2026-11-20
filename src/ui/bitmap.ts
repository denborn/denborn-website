/**
 * Small drawings of Denborn's own, written as rows of `#` (a pixel) and `.`
 * (none), drawn as an SVG path on whole pixels.
 */

/** Turns rows of `#` and `.` into the outline of their filled squares, moved by `dx` and `dy`. */
export function bitmapPath(rows: readonly string[], dx = 0, dy = 0): string {
  return rows.flatMap((row, y) => Array.from({ length: row.length }, (_, x) => (row[x] === '#' ? `M${x + dx} ${y + dy}h1v1h-1z` : ''))).join('')
}
