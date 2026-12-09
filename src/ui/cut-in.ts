/**
 * A campaign's cut-in (decisions 573, 585 and 592): its cutscene and its name
 * coming onto the top screen, and leaving it. Here are its numbers and what
 * is worked out from a panel's place and from a name; `campaign-cut-in.tsx`
 * draws it. Pure.
 *
 * A panel sits where the games drew it for: against the edge or the corner of
 * the screen its unbordered sides lay on. It slides in from that side, and
 * out by it. The name is its title, in the manner of Persona 5's menus and of
 * neo-brutalism (decision 592): its lines on slanted bars, one over the
 * other, shot in from either side by turns.
 */
import { type ScreenPlace, type ScreenSide, sidesOf } from '../data/cutscenes.ts'

/** In seconds and in DS pixels. Denborn's own: the games' timings are documented nowhere reachable. */
export const CUT_IN = {
  /** The panel sliding in, and out. */
  come: 0.28,
  go: 0.16,
  /** With several panels (decision 594), each starts this long after the one before it. */
  panelAfter: 0.08,
  /** The title starts this long after the last panel. */
  titleAfter: 0.12,
  /** One bar of the title shot in, and how long after the one over it the next starts. */
  bar: 0.18,
  barAfter: 0.06,
  /** The panel of a campaign that has no cutscene: an empty frame of this size, in the corner most panels sit in. */
  blank: { width: 112, height: 88, sits: 'top-right' },
} as const

/** The side of the screen a panel slides in from, and out by: its own side; for one in a corner, the left or the right. */
export function comesFrom(sits: ScreenPlace): ScreenSide {
  const sides = sidesOf(sits)
  return sides.find((side) => side === 'left' || side === 'right') ?? sides[0] ?? 'right'
}

/** How far a panel is from its place while it is out of the screen, as shares of its own width and height. */
export function awayBy(sits: ScreenPlace): { x: number; y: number } {
  const from = comesFrom(sits)
  return { x: from === 'left' ? -1 : from === 'right' ? 1 : 0, y: from === 'top' ? -1 : from === 'bottom' ? 1 : 0 }
}

/**
 * Where the title stands: across the bottom of the screen while no panel sits there; else across its top while none sits
 * there; else across the bottom all the same, over the panels.
 */
export function titleAt(panels: readonly ScreenPlace[]): 'top' | 'bottom' {
  const taken = (side: ScreenSide): boolean => panels.some((sits) => sidesOf(sits).includes(side))
  return taken('bottom') && !taken('top') ? 'top' : 'bottom'
}

/** How long after the first a panel starts to come in: they come one after the other, in their order (decision 594). */
export function panelDelay(at: number): number {
  return at * CUT_IN.panelAfter
}

/** How long after the first panel the title starts: after the last of them; after the empty panel where there is none. */
export function titleDelay(panels: number): number {
  return CUT_IN.titleAfter + panelDelay(Math.max(0, panels - 1))
}

/** The side a bar of the title is shot in from: the left for the first, then by turns. */
export function barFrom(line: number): 'left' | 'right' {
  return line % 2 === 0 ? 'left' : 'right'
}

/** The letters of a name as the eye counts them: an accented letter is one. */
export function lettersOf(name: string): string[] {
  return Array.from(name.normalize('NFC'))
}

/** A name's words laid on lines of so many letters at most, a word never broken; one longer than a line has a line to itself. */
export function linesOf(name: string, most: number): string[] {
  const lines: string[] = []
  for (const word of name.trim().split(/\s+/)) {
    if (word === '') continue
    const last = lines.at(-1)
    if (last !== undefined && lettersOf(last).length + 1 + lettersOf(word).length <= most) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  return lines
}

/**
 * A name as its title: its lines, a bar each, and the size they are lettered at, in DS text units. As large as lets it
 * stand on the screen: a short name on one bar, the longest a campaign may have (60 letters) on four at most.
 */
export function titleOf(name: string): { lines: string[]; size: number } {
  const letters = lettersOf(name.trim()).length
  if (letters <= 12) return { lines: linesOf(name, 12), size: 28 }
  if (letters <= 28) return { lines: linesOf(name, 14), size: 20 }
  return { lines: linesOf(name, 20), size: 14 }
}
