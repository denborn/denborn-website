import { describe, expect, it } from 'vitest'
import { type DollMoment, dollAt, dollLength } from './doll'

/** Which picture stands, at each tenth of a moment. */
const shown = (moment: DollMoment): string[] => Array.from({ length: 10 }, (_, tenth) => dollAt(moment, 'near', (dollLength(moment) * tenth) / 10)?.shows ?? 'over')

describe("the doll's moments", () => {
  it('last as long as their moves, then are over', () => {
    for (const moment of ['comes', 'aside', 'back', 'goes'] as const) {
      expect(dollAt(moment, 'far', dollLength(moment) - 1)).toBeDefined()
      expect(dollAt(moment, 'far', dollLength(moment))).toBeUndefined()
    }
  })

  it('change the picture once, the Pokémon for the doll as it comes and steps back, the doll for the Pokémon as it steps aside and goes', () => {
    const changes = (moment: DollMoment): string[] => shown(moment).filter((each, at, all) => at === 0 || each !== all[at - 1])
    expect(changes('comes')).toEqual(['pokemon', 'doll'])
    expect(changes('back')).toEqual(['pokemon', 'doll'])
    expect(changes('aside')).toEqual(['doll', 'pokemon'])
    expect(changes('goes')).toEqual(['doll', 'pokemon'])
  })

  it('step aside one way on the near side and the other on the far side, and end where they began', () => {
    const middle = dollLength('aside') / 2 - 1
    expect(dollAt('aside', 'near', middle)?.x).toBeLessThan(0)
    expect(dollAt('aside', 'far', middle)?.x).toBeGreaterThan(0)
    for (const side of ['near', 'far'] as const) {
      const last = dollAt('aside', side, dollLength('aside') - 0.01)
      expect(Math.abs(last?.x ?? 1)).toBeLessThan(1)
      expect(Math.abs(last?.y ?? 1)).toBeLessThan(1)
    }
  })

  it('bring the doll down from above and fade it out darkening', () => {
    const fallen = dollLength('comes') * 0.4
    expect(dollAt('comes', 'near', fallen)?.y).toBeLessThan(0)
    expect(dollAt('comes', 'near', 0)?.scaleX).toBe(1)
    const fading = dollAt('goes', 'far', dollLength('goes') / 4)
    expect(fading?.darken).toBeGreaterThan(0)
    expect(fading?.opacity).toBeLessThan(1)
  })
})
