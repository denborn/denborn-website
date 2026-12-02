/**
 * A character evolving on the den (decisions 366 and 375). Everyone on the
 * plain stops and the den's light goes out; the one evolving jumps into the
 * den, then up, and stays in the air over it; a "!" comes over everyone else,
 * who look at it, and the sky darkens while it does not move; then it changes
 * as in the games (below); in its new form it comes down into the den and
 * jumps back to where it stood, and the light comes back.
 *
 * The change itself, after the games' own evolution: it grows and turns to a
 * white shape; the shape goes back and forth between its old form and its new
 * one, each shrinking as the other swells, faster and faster; it flashes
 * larger still, then stands in its new form and comes back to its size.
 *
 * Denborn's own timings. Pure: what it looks like at a moment is worked out
 * from the time alone, in milliseconds.
 */
export const EVOLUTION = {
  /** It grows to its large size, and turns white half-way through. */
  whiten: 520,
  /** How many times its shape changes form, how long the first change lasts and how long the last. */
  swaps: 14,
  slowest: 340,
  fastest: 70,
  /** White and larger still, in its new form. */
  flash: 260,
  /** Its colours back, it comes down to its own size. */
  settle: 320,
  /** How many times its own size it is drawn while it evolves, and at the flash. */
  grown: 2,
  burst: 2.4,
  /** A form that gives way shrinks to this share of the large size, and the one that takes its place swells from it. */
  shrunk: 0.6,
  /** How often it is drawn again, in milliseconds. */
  frame: 40,
} as const

/** What is drawn of it at a moment: which form, as a white shape or in its colours, and how many times its own size. */
export interface EvolutionFrame {
  shows: 'old' | 'new'
  white: boolean
  size: number
}

/** How long the change of form number `swap` lasts, the first being 0: each shorter than the last. */
export function swapLength(swap: number): number {
  return EVOLUTION.slowest + (EVOLUTION.fastest - EVOLUTION.slowest) * (swap / (EVOLUTION.swaps - 1))
}

/** How long all the changes of form last together. */
const SWAPPING = Array.from({ length: EVOLUTION.swaps }, (_, swap) => swapLength(swap)).reduce((sum, length) => sum + length, 0)

/** How long the whole of it lasts. */
export const EVOLUTION_LENGTH = EVOLUTION.whiten + SWAPPING + EVOLUTION.flash + EVOLUTION.settle

/** A share of the way from one size to another, in three hard steps: sizes are held, as the games hold a frame. */
const stepped = (from: number, to: number, share: number): number => from + (to - from) * (Math.min(3, Math.floor(share * 4)) / 3)

/** What is drawn `elapsed` milliseconds into it; nothing once it is over. */
export function evolutionAt(elapsed: number): EvolutionFrame | undefined {
  if (elapsed < 0 || elapsed >= EVOLUTION_LENGTH) return undefined
  if (elapsed < EVOLUTION.whiten) {
    const share = elapsed / EVOLUTION.whiten
    return { shows: 'old', white: share >= 0.5, size: stepped(1, EVOLUTION.grown, share) }
  }
  let into = elapsed - EVOLUTION.whiten
  for (let swap = 0; swap < EVOLUTION.swaps; swap++) {
    const length = swapLength(swap)
    if (into < length) {
      const share = into / length
      // The form that was there shrinks for the first half of the change; the other swells for the second.
      const coming = swap % 2 === 0 ? 'new' : 'old'
      const going = coming === 'new' ? 'old' : 'new'
      const small = EVOLUTION.grown * EVOLUTION.shrunk
      return share < 0.5 ? { shows: going, white: true, size: stepped(EVOLUTION.grown, small, share * 2) } : { shows: coming, white: true, size: stepped(small, EVOLUTION.grown, share * 2 - 1) }
    }
    into -= length
  }
  // The changes are an even number: the last form to swell was the old one, and the flash brings the new one for good.
  if (into < EVOLUTION.flash) return { shows: 'new', white: true, size: EVOLUTION.burst }
  return { shows: 'new', white: false, size: stepped(EVOLUTION.grown, 1, (into - EVOLUTION.flash) / EVOLUTION.settle) }
}

// --- The whole of it, on the den (decision 375) ----------------------------------------------------------------------

export const SHOW = {
  /** Everyone stops where they are, and the den's light goes out. */
  stun: 480,
  /** It jumps from where it stood into the den. */
  leapIn: 440,
  /** It stays in the den a moment. */
  crouch: 160,
  /** It jumps up, and stays in the air over the den. */
  rise: 320,
  /** In the air, it does not move: a "!" is over everyone else, and the sky darkens. */
  hush: 1000,
  /** In its new form, still in the air: what happened is said. */
  shown: 400,
  /** It comes down into the den. */
  descend: 320,
  /** It stays there a moment. */
  land: 160,
  /** It jumps back to where it stood. */
  leapOut: 440,
  /** How high a jump goes at its top, and how high over the den's ground it stays in the air, in pixels of the scene. */
  arc: 22,
  lift: 30,
} as const

/** The steps of it, in their order. */
export type ShowPhase = 'stun' | 'leapIn' | 'crouch' | 'rise' | 'hush' | 'change' | 'shown' | 'descend' | 'land' | 'leapOut'

const PHASES: readonly (readonly [ShowPhase, number])[] = [
  ['stun', SHOW.stun],
  ['leapIn', SHOW.leapIn],
  ['crouch', SHOW.crouch],
  ['rise', SHOW.rise],
  ['hush', SHOW.hush],
  ['change', EVOLUTION_LENGTH],
  ['shown', SHOW.shown],
  ['descend', SHOW.descend],
  ['land', SHOW.land],
  ['leapOut', SHOW.leapOut],
]

/** How long a step lasts. */
export function phaseLength(phase: ShowPhase): number {
  return PHASES.find(([name]) => name === phase)?.[1] ?? 0
}

/** When a step starts, from the start of the whole. */
export function phaseStart(phase: ShowPhase): number {
  let start = 0
  for (const [name, length] of PHASES) {
    if (name === phase) return start
    start += length
  }
  return start
}

/** How long the whole of it lasts. */
export const SHOW_LENGTH = PHASES.reduce((sum, [, length]) => sum + length, 0)

/** When it is in its new form for good: what happened can be said from then on. */
export const SHOW_CHANGED_AT = phaseStart('shown')

/** The one evolving at a moment of the whole: where it is, and what is drawn of it. */
export interface ShowFrame {
  phase: ShowPhase
  /** How far it is on the way from where it stood to the den: 0 where it stood, 1 in the den. */
  along: number
  /** How high over the ground its feet are, in whole pixels of the scene. */
  lift: number
  /** What is drawn in the place of its sprite: its old form until it changes, then the change. Nothing once it has changed: its own sprite is its new form. */
  figure: EvolutionFrame | undefined
}

/** As it was before the change: its old form, in its colours, at its size. */
const AS_IT_WAS: EvolutionFrame = { shows: 'old', white: false, size: 1 }

/** How high a jump is `share` of the way through it: up fast, slower at the top, down again. */
const jump = (share: number): number => Math.round(SHOW.arc * 4 * share * (1 - share))

/** The step under way `elapsed` milliseconds into the whole, how long it has lasted and how far through it that is; nothing before the start and once it is over. */
function stepAt(elapsed: number): { phase: ShowPhase; into: number; share: number } | undefined {
  if (elapsed < 0) return undefined
  let into = elapsed
  for (const [phase, length] of PHASES) {
    if (into < length) return { phase, into, share: into / length }
    into -= length
  }
  return undefined
}

/** The one evolving, `elapsed` milliseconds into the whole; nothing before the start and once it is over. */
export function showAt(elapsed: number): ShowFrame | undefined {
  const step = stepAt(elapsed)
  if (!step) return undefined
  const { phase, into, share } = step
  switch (phase) {
    case 'stun':
      return { phase, along: 0, lift: 0, figure: AS_IT_WAS }
    case 'leapIn':
      return { phase, along: share, lift: jump(share), figure: AS_IT_WAS }
    case 'crouch':
      return { phase, along: 1, lift: 0, figure: AS_IT_WAS }
    case 'rise':
      // Fast off the ground, slower as it comes to where it stays.
      return { phase, along: 1, lift: Math.round(SHOW.lift * (1 - (1 - share) * (1 - share))), figure: AS_IT_WAS }
    case 'hush':
      return { phase, along: 1, lift: SHOW.lift, figure: AS_IT_WAS }
    case 'change':
      return { phase, along: 1, lift: SHOW.lift, figure: evolutionAt(into) }
    case 'shown':
      return { phase, along: 1, lift: SHOW.lift, figure: undefined }
    case 'descend':
      // Slow to leave the air, faster as it comes down.
      return { phase, along: 1, lift: Math.round(SHOW.lift * (1 - share * share)), figure: undefined }
    case 'land':
      return { phase, along: 1, lift: 0, figure: undefined }
    case 'leapOut':
      return { phase, along: 1 - share, lift: jump(share), figure: undefined }
  }
}

/** What the whole does to the scene at a moment. */
export interface ShowScene {
  /** The den's light is out: from the first moment to the last, and it comes back once the one evolving is off the den. */
  lightOut: boolean
  /** The sky is dark: while it stays in the air without moving, and while it changes. */
  eclipsed: boolean
  /** A "!" is over everyone else: while it stays in the air without moving. */
  marked: boolean
}

/** The scene as it is when nothing evolves. */
export const SCENE_AT_REST: ShowScene = { lightOut: false, eclipsed: false, marked: false }

/** What the whole does to the scene `elapsed` milliseconds into it; nothing before the start and once it is over. */
export function sceneAt(elapsed: number): ShowScene {
  const phase = stepAt(elapsed)?.phase
  if (phase === undefined) return SCENE_AT_REST
  return { lightOut: true, eclipsed: phase === 'hush' || phase === 'change', marked: phase === 'hush' }
}
