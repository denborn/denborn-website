import { describe, expect, it } from 'vitest'
import { EVOLUTION, EVOLUTION_LENGTH, SCENE_AT_REST, SHOW, SHOW_CHANGED_AT, SHOW_LENGTH, type ShowPhase, evolutionAt, phaseLength, phaseStart, sceneAt, showAt, swapLength } from './evolution-fx'

describe('a character evolving on the plain', () => {
  it('starts as it was, in its colours and at its size, and is over once it has lasted its time', () => {
    expect(evolutionAt(0)).toEqual({ shows: 'old', white: false, size: 1 })
    expect(evolutionAt(EVOLUTION_LENGTH)).toBeUndefined()
    expect(evolutionAt(-1)).toBeUndefined()
  })

  it('turns to a white shape, and is in its colours again only in its new form', () => {
    let white = false
    for (let elapsed = 0; elapsed < EVOLUTION_LENGTH; elapsed += EVOLUTION.frame) {
      const frame = evolutionAt(elapsed)
      if (!frame) throw new Error(`nothing at ${elapsed}`)
      if (frame.white) white = true
      // Once white, it shows colours again only as the new form.
      if (white && !frame.white) expect(frame.shows).toBe('new')
      if (!white) expect(frame.shows).toBe('old')
    }
    expect(white).toBe(true)
  })

  it('goes back and forth between its two forms, faster and faster', () => {
    for (let swap = 1; swap < EVOLUTION.swaps; swap++) expect(swapLength(swap)).toBeLessThan(swapLength(swap - 1))
    let changes = 0
    let before = evolutionAt(EVOLUTION.whiten)?.shows
    for (let elapsed = EVOLUTION.whiten; elapsed < EVOLUTION_LENGTH; elapsed += 5) {
      const shows = evolutionAt(elapsed)?.shows
      if (shows !== before) changes++
      before = shows
    }
    // Each change of form shows the other one once; the flash then brings the new one for good.
    expect(changes).toBeGreaterThanOrEqual(EVOLUTION.swaps)
  })

  it('ends in its new form, in its colours, back at its own size', () => {
    expect(evolutionAt(EVOLUTION_LENGTH - 1)).toEqual({ shows: 'new', white: false, size: 1 })
  })

  it('is never drawn smaller than itself, nor larger than at its flash', () => {
    for (let elapsed = 0; elapsed < EVOLUTION_LENGTH; elapsed += 7) {
      const size = evolutionAt(elapsed)?.size ?? 1
      expect(size).toBeGreaterThanOrEqual(1)
      expect(size).toBeLessThanOrEqual(EVOLUTION.burst)
    }
  })
})

describe('the whole of an evolution, on the den (decision 375)', () => {
  /** Every frame of it, as the screen draws them. */
  const frames = (): { elapsed: number; frame: NonNullable<ReturnType<typeof showAt>> }[] => {
    const all = []
    for (let elapsed = 0; elapsed < SHOW_LENGTH; elapsed += EVOLUTION.frame) {
      const frame = showAt(elapsed)
      if (!frame) throw new Error(`nothing at ${elapsed}`)
      all.push({ elapsed, frame })
    }
    return all
  }

  it('goes through its steps in their order, each in its time, and is over after the last', () => {
    const order: ShowPhase[] = ['stun', 'leapIn', 'crouch', 'rise', 'hush', 'change', 'shown', 'descend', 'land', 'leapOut']
    const seen = frames().map(({ frame }) => frame.phase)
    expect([...new Set(seen)]).toEqual(order)
    expect(seen).toEqual([...seen].sort((one, other) => order.indexOf(one) - order.indexOf(other)))
    for (const phase of order) expect(showAt(phaseStart(phase))?.phase).toBe(phase)
    expect(phaseStart('leapOut') + phaseLength('leapOut')).toBe(SHOW_LENGTH)
    expect(showAt(SHOW_LENGTH)).toBeUndefined()
    expect(showAt(-1)).toBeUndefined()
  })

  it('leaves from where it stood on the ground, and is back there on the ground at the end', () => {
    expect(showAt(0)).toMatchObject({ along: 0, lift: 0 })
    const last = showAt(SHOW_LENGTH - 1)
    expect(last?.along).toBeCloseTo(0, 2)
    expect(last?.lift).toBe(0)
  })

  it('jumps into the den and out of it: off the ground on the way, on it at both ends', () => {
    for (const phase of ['leapIn', 'leapOut'] as const) {
      const start = phaseStart(phase)
      const length = phaseLength(phase)
      expect(showAt(start)?.lift).toBe(0)
      expect(showAt(start + length / 2)?.lift).toBe(SHOW.arc)
      expect(showAt(start + length - 1)?.lift).toBeLessThanOrEqual(1)
    }
    // Further and further in, then further and further out.
    const along = (phase: ShowPhase): number[] => frames().filter(({ frame }) => frame.phase === phase).map(({ frame }) => frame.along)
    expect(along('leapIn')).toEqual([...along('leapIn')].sort((one, other) => one - other))
    expect(along('leapOut')).toEqual([...along('leapOut')].sort((one, other) => other - one))
  })

  it('stays in the den from its jump in to its jump out, and in the air over it, still, while it is looked at and while it changes', () => {
    for (const { frame } of frames()) {
      if (frame.phase !== 'stun' && frame.phase !== 'leapIn' && frame.phase !== 'leapOut') expect(frame.along).toBe(1)
      if (frame.phase === 'hush' || frame.phase === 'change' || frame.phase === 'shown') expect(frame.lift).toBe(SHOW.lift)
      if (frame.phase === 'crouch' || frame.phase === 'land') expect(frame.lift).toBe(0)
      expect(frame.lift).toBeGreaterThanOrEqual(0)
      expect(frame.lift).toBeLessThanOrEqual(SHOW.lift)
      expect(Number.isInteger(frame.lift)).toBe(true)
    }
  })

  it('is its old form until it changes, the change while it changes, and its own new form after', () => {
    for (const { elapsed, frame } of frames()) {
      if (elapsed < phaseStart('change')) expect(frame.figure).toEqual({ shows: 'old', white: false, size: 1 })
      else if (elapsed < SHOW_CHANGED_AT) expect(frame.figure).toEqual(evolutionAt(elapsed - phaseStart('change')))
      else expect(frame.figure).toBeUndefined()
    }
  })

  it('puts the den’s light out for the whole of it, darkens the sky while it is in the air and changes, and marks the others only while it is looked at', () => {
    for (const { elapsed, frame } of frames()) {
      expect(sceneAt(elapsed)).toEqual({ lightOut: true, eclipsed: frame.phase === 'hush' || frame.phase === 'change', marked: frame.phase === 'hush' })
    }
    expect(sceneAt(-1)).toEqual(SCENE_AT_REST)
    expect(sceneAt(SHOW_LENGTH)).toEqual(SCENE_AT_REST)
  })
})
