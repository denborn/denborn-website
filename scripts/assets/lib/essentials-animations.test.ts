import { describe, expect, it } from 'vitest'
import { AnimationReadingError, type EssentialsTiming, colorOf, essentialsAnimations, flashesInASecond } from './essentials-animations.ts'
import { readMarshal } from './marshal.ts'
import { marshal as m } from './test-marshal.ts'

type Pair = readonly [string, number[]]

/** A cell's 27 places, as Essentials lays them out, with some changed. */
function cell(changes: Record<number, number> = {}): number[] {
  const places = [128, 224, 100, 0, 0, 0, 1, 0, 255, null, null, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 4]
  return m.array(places.map((place, i) => (changes[i] !== undefined ? m.int(changes[i]) : place === null ? m.nil() : m.int(place))))
}

function animation(name: string, frames: number[][], extra: readonly Pair[] = [], timings: number[][] = []): number[] {
  return m.withIvars(m.userClass('PBAnimation', m.array([])), [
    ['@id', m.int(-1)],
    ['@name', m.utf8(name)],
    ['@graphic', m.utf8('Made-up sheet')],
    ['@hue', m.int(0)],
    ['@position', m.int(4)],
    ['@array', m.array(frames)],
    ['@timing', m.array(timings)],
    ['@scope', m.int(0)],
    ...extra,
  ])
}

function file(...animations: number[][]): Uint8Array {
  return m.file(m.withIvars(m.userClass('PBAnimations', m.array([])), [['@array', m.array(animations)], ['@selected', m.int(0)]]))
}

const timing = (fields: readonly Pair[]): number[] => m.object('PBAnimTiming', fields)

describe("Essentials' animations read into plain data", () => {
  it('keeps every place of the file, its frames, cells and timings', () => {
    const read = essentialsAnimations(
      readMarshal(
        file(
          animation('Move:MADEUP', [m.array([cell({ 0: 140 }), cell({ 26: 1, 5: 1, 25: 3, 7: -2, 4: 1 }), m.nil(), cell({ 7: 3, 3: 90 })])], [], [
            timing([['@frame', m.int(2)], ['@timingType', m.int(0)], ['@name', m.utf8('Made-up sound')], ['@volume', m.int(70)], ['@pitch', m.int(110)], ['@flashColor', m.color(255, 255, 255, 255)]]),
            timing([['@frame', m.int(0)], ['@timingType', m.int(1)], ['@name', m.utf8('Made-up bg')], ['@bgX', m.int(-10)], ['@opacity', m.int(128)]]),
          ]),
          m.nil(),
          animation('Common:Made', []),
        ),
      ),
    )
    expect(read.animations).toHaveLength(3)
    expect(read.animations[1]).toBeNull()
    const [first] = read.animations
    expect(first?.name).toBe('Move:MADEUP')
    expect(first?.frames[0]?.[0]).toMatchObject({ x: 140, y: 224, zoomX: 100, zoomY: 100, opacity: 255, visible: true, focus: 4, priority: 1, blend: 0, mirror: false })
    expect(first?.frames[0]?.[1]).toMatchObject({ focus: 1, blend: 1, priority: 3, pattern: -2, mirror: true })
    expect(first?.frames[0]?.[2]).toBeNull()
    expect(first?.frames[0]?.[3]).toMatchObject({ pattern: 3, angle: 90 })
    expect(first?.timings).toEqual([
      { frame: 2, type: 0, name: 'Made-up sound', volume: 70, pitch: 110, bgX: null, bgY: null, opacity: null, color: [null, null, null, null], duration: 5 },
      { frame: 0, type: 1, name: 'Made-up bg', volume: 80, pitch: 100, bgX: -10, bgY: null, opacity: 128, color: [null, null, null, null], duration: 5 },
    ])
    expect(read.animations[2]?.index).toBe(2)
  })

  it('reads a Color as four doubles', () => {
    const bytes = Uint8Array.from(m.color(1, 2.5, 3, 255).slice(-32))
    expect(colorOf(bytes)).toEqual([1, 2.5, 3, 255])
  })

  it('stops on a field it does not know, naming the animation', () => {
    const unknown = file(animation('Move:FLIPPED', [], [['@flipped', m.raw('T')]]))
    expect(() => essentialsAnimations(readMarshal(unknown))).toThrow(AnimationReadingError)
    expect(() => essentialsAnimations(readMarshal(unknown))).toThrow(/Move:FLIPPED.*@flipped/)
  })

  it('stops on a class, a cell or a value it does not know', () => {
    expect(() => essentialsAnimations(readMarshal(m.file(m.array([]))))).toThrow(/not PBAnimations/)
    expect(() => essentialsAnimations(readMarshal(file(animation('Move:SHORT', [m.array([m.array([m.int(1)])])]))))).toThrow(/1 places, not 27/)
    expect(() => essentialsAnimations(readMarshal(file(animation('Move:BLEND', [m.array([cell({ 5: 3 })])]))))).toThrow(/blend 3/)
    expect(() => essentialsAnimations(readMarshal(file(animation('Move:FOCUS', [m.array([cell({ 26: 0 })])]))))).toThrow(/focus 0/)
    expect(() => essentialsAnimations(readMarshal(file(animation('Move:TIMING', [], [], [timing([['@frame', m.int(0)], ['@timingType', m.int(7)]])]))))).toThrow(/type 7/)
    expect(() => essentialsAnimations(readMarshal(file(animation('Move:OBJECT', [], [], [m.object('Other', [])]))))).toThrow(/not a PBAnimTiming/)
  })
})

describe('flashes, counted as WCAG counts them', () => {
  const set = (frame: number): EssentialsTiming => ({ frame, type: 3, name: 'Made-up flash', volume: 80, pitch: 100, bgX: null, bgY: null, opacity: 255, color: [null, null, null, null], duration: 5 })
  it('counts a pair of opposing changes as one flash, several timings on one frame as one change, a fade as none', () => {
    expect(flashesInASecond({ timings: [set(0), set(1)] })).toBe(1)
    expect(flashesInASecond({ timings: [set(0), set(0), set(1), { ...set(1), type: 4, duration: 1 }] })).toBe(1)
    expect(flashesInASecond({ timings: [set(0), { ...set(5), type: 4, duration: 10 }] })).toBe(0)
  })

  it('finds the most any one second holds', () => {
    const flicker = [0, 1, 4, 5, 8, 9, 12, 13].map(set)
    expect(flashesInASecond({ timings: flicker })).toBe(4)
    expect(flashesInASecond({ timings: [0, 1, 30, 31, 60, 61].map(set) })).toBe(1)
  })
})
