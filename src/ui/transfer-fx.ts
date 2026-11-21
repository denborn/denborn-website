/**
 * A character carried by the den's light on the import screen, drawn as data
 * (decision 355), as a dead one is drawn as a ghost (ghost.ts). It comes in
 * parts: two rings fall onto the den; its squares rain down the surging light
 * and stack from its feet up; whole, in cyan lines, it glitches; a white line
 * goes down it and gives it its colours; it flashes white. Kept, or sent back,
 * it glitches hard, then its squares are sucked into the pit, or stream back
 * up. Pure: what it looks like at a moment is worked out from the time alone,
 * in milliseconds since that part of its way began.
 */
import { chanceOf } from './ghost'
import { TRANSFER } from './motion'

export const DATA = {
  /** It is made of squares this many of its pixels a side: large enough to be seen falling, as blocks of data. */
  square: 3,
  /** How often it is drawn again, in milliseconds. */
  frame: 40,
  /** The share of the stream one square takes to fall into its place. */
  fall: 0.3,
  /** Of when a square starts falling: the share left to its own chance, the rest going from its feet up. */
  scatter: 0.25,
  /** Its rows jump aside in bands this many squares tall, as far as `aside` of its pixels either way. */
  band: 2,
  aside: 2,
  /** The share of its bands that are aside at a draw: while it glitches, and when it glitches hard before it goes. */
  jumpy: 0.3,
  burst: 0.6,
  /** The streaks running down the light while it comes: how many, how long, how fast, in its pixels and pixels a second. */
  streaks: 6,
  streak: 8,
  streakSpeed: 260,
  /** Of its going: the share of the way by which every square has set off; each then takes the rest to get there. */
  setOff: 0.5,
} as const

const ms = (seconds: number): number => seconds * 1000

/** The parts of its coming, one after the other. */
export type ComingPart = 'drop' | 'stream' | 'compile' | 'scan' | 'flash'
const COMING: readonly ComingPart[] = ['drop', 'stream', 'compile', 'scan', 'flash']

/** Where it is in its coming, `elapsed` milliseconds in: the part, and how far through it, from 0 to 1. Nothing once it has come. */
export function comingAt(elapsed: number): { part: ComingPart; share: number } | undefined {
  let start = 0
  for (const part of COMING) {
    const length = ms(TRANSFER[part])
    if (elapsed < start + length) return { part, share: Math.max(0, (elapsed - start) / length) }
    start += length
  }
  return undefined
}

/** How long a way out lasts, in milliseconds: the burst, then the squares going. */
export function goingLength(way: 'sink' | 'up'): number {
  return ms(TRANSFER.burst + TRANSFER[way])
}

/** Where it is on its way out, `elapsed` milliseconds in: glitching, or its squares going, how far, from 0 to 1. Nothing once gone. */
export function goingAt(elapsed: number, way: 'sink' | 'up'): { part: 'burst' | 'going'; share: number } | undefined {
  const burst = ms(TRANSFER.burst)
  if (elapsed < burst) return { part: 'burst', share: elapsed / burst }
  const length = ms(TRANSFER[way])
  if (elapsed < burst + length) return { part: 'going', share: (elapsed - burst) / length }
  return undefined
}

/**
 * When one of its squares starts falling, as a share of the stream: those at
 * its feet first and those at its head last, each a little apart by its own
 * chance, every one in its place by the end. `row` is the square's, from the
 * top, of `rows`.
 */
export function startOf(row: number, rows: number, chance: number): number {
  const fromFeet = rows > 1 ? (rows - 1 - row) / (rows - 1) : 0
  return (1 - DATA.fall) * ((1 - DATA.scatter) * fromFeet + DATA.scatter * chance)
}

/**
 * How much of its fall a square has left, `share` of the stream in: nothing
 * (`undefined`) before it starts, from 1 to 0 as it falls faster and faster,
 * and 0 once it is in its place.
 */
export function fallLeft(share: number, start: number): number | undefined {
  const since = (share - start) / DATA.fall
  if (since < 0) return undefined
  if (since >= 1) return 0
  return 1 - since * since
}

/**
 * How far along its way out a square is, `share` of the way in: 0 in its
 * place, then from 0 to 1 faster and faster, and nothing (`undefined`) once it
 * is gone. `order` is when it sets off, from 0 (first) to 1 (last).
 */
export function wayOut(share: number, order: number): number | undefined {
  const since = (share - DATA.setOff * order) / (1 - DATA.setOff)
  if (since <= 0) return 0
  if (since >= 1) return undefined
  return since * since
}

/**
 * How far aside a band of its rows is drawn at the `tick`th draw, in its
 * pixels: mostly not at all; `jumpy` of the bands are, up to `aside` either
 * way, never by none.
 */
export function asideOf(band: number, tick: number, jumpy: number): number {
  if (chanceOf(band, tick) >= jumpy) return 0
  const side = chanceOf(band + 1000, tick) * 2 - 1
  return side < 0 ? -Math.max(1, Math.round(-side * DATA.aside)) : Math.max(1, Math.round(side * DATA.aside))
}

/** The row of the lowest pixel of the `nth` streak running down a light `rows` pixels tall, `elapsed` milliseconds in. */
export function streakRow(nth: number, elapsed: number, rows: number): number {
  const lap = rows + DATA.streak
  const from = chanceOf(nth, 7) * lap
  return Math.floor((from + (elapsed / 1000) * DATA.streakSpeed) % lap)
}
