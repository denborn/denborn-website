/**
 * The den's light pouring down a bottom screen (decision 377), when a player
 * is let into a session: the light of the den above comes down the screen in
 * squares, each column a little behind or ahead of its neighbours, in the
 * light's own strips of pink, palest in the middle; it covers the screen; on
 * the screen that comes it holds a moment, then breaks up from the bottom up,
 * each square lifting before it goes. The answer to the red burst that covers
 * the den while the session is reached. Denborn's own. Pure: what shows at a
 * moment is worked out from the time alone, in milliseconds.
 */
import { chanceOf } from './ghost'

export const POUR = {
  /** A square's side, in DS pixels, and how many of them a screen of 256 by 192 holds across and down. */
  square: 8,
  columns: 32,
  rows: 24,
  /** How long the light takes to reach the screen's bottom edge in every column, in milliseconds. */
  fall: 320,
  /** How long it stays whole over the screen that came, before it breaks up, in milliseconds. */
  hold: 80,
  /** How long it takes to break up, in milliseconds. */
  clear: 400,
  /** How many rows a column's front may be behind the foremost one. */
  ragged: 5,
  /** Of the breaking up: the share by which every square has let go. A square is lifted for the rest of it, then gone. */
  letGo: 0.75,
  /** How much of when a square lets go is the row it is on, the lower the sooner; the rest is its own chance. */
  byRow: 0.6,
  /** How many columns a strip of one pink is wide: the light's eight strips, across the whole screen. */
  strip: 4,
  /** How often it is drawn again, in milliseconds. */
  frame: 40,
} as const

/** How long it lasts on the screen that comes: its hold, then its breaking up. */
export const POUR_OPENING = POUR.hold + POUR.clear

/** The light's pinks, from the palest, in its middle, to the deepest, at its sides. */
export type PourTone = 0 | 1 | 2 | 3

/** The pink of a column: the light's own strips, palest in the screen's middle and deeper toward each side. */
export function toneOf(column: number): PourTone {
  const fromMiddle = Math.abs(column - (POUR.columns - 1) / 2)
  const tone = Math.min(3, Math.floor(fromMiddle / POUR.strip))
  return tone === 0 || tone === 1 || tone === 2 ? tone : 3
}

/**
 * How many rows of a column the light covers, from the top, `elapsed`
 * milliseconds after it began to pour: none at first, all of them once it has
 * fallen. It comes down fast and slows as it lands, as the burst surges; each
 * column is a few rows behind the foremost, always the same few, so that the
 * front is ragged.
 */
export function frontAt(column: number, elapsed: number): number {
  const share = Math.min(1, Math.max(0, elapsed / POUR.fall))
  const reach = (POUR.rows + POUR.ragged) * (1 - (1 - share) * (1 - share))
  const behind = Math.floor(chanceOf(column, 0) * (POUR.ragged + 1))
  return Math.min(POUR.rows, Math.max(0, Math.floor(reach) - behind))
}

/** What is drawn of a square while the light pours: the whole of it, or half of it, palest, for the foremost of its column. */
export type PouringSquare = 'whole' | 'front'

/** A square `elapsed` milliseconds after the light began to pour; nothing where the light has not got. */
export function pouringAt(column: number, row: number, elapsed: number): PouringSquare | undefined {
  const front = frontAt(column, elapsed)
  if (row < front) return 'whole'
  return row === front && front > 0 ? 'front' : undefined
}

/** When a square lets go, in milliseconds after the screen came: after the hold, the lower rows sooner, each at a moment of its own. */
export function letsGoAt(column: number, row: number): number {
  const fromBottom = (POUR.rows - 1 - row) / (POUR.rows - 1)
  // Another chance than the one its column pours by: a column that lagged does not also linger.
  const turn = POUR.byRow * fromBottom + (1 - POUR.byRow) * chanceOf(column + POUR.columns, row)
  return POUR.hold + POUR.clear * POUR.letGo * turn
}

/** What is drawn of a square while the light breaks up: the whole of it, or half of it, lifted, once it has let go. */
export type ClearingSquare = 'whole' | 'lifted'

/** A square `elapsed` milliseconds after the screen came under the light; nothing once it is gone. */
export function clearingAt(column: number, row: number, elapsed: number): ClearingSquare | undefined {
  const since = elapsed - letsGoAt(column, row)
  if (since < 0) return 'whole'
  return since < POUR.clear * (1 - POUR.letGo) ? 'lifted' : undefined
}
