import { describe, expect, it } from 'vitest'
import { type MusicDefaults, SILENCE, musicNow } from './music'

const DEFAULTS: MusicDefaults = { menu: 'menu.dungeon', session: 'bw.town', wild: 'bw.wild', victory: 'bw.victory', evolution: 'bw.evolution' }

describe('which music plays', () => {
  it("plays the menu's outside a session", () => {
    expect(musicNow({ at: 'outside' }, DEFAULTS)).toBe('menu.dungeon')
  })

  it("plays the session's own until the game master picks, then the pick, silence included", () => {
    expect(musicNow({ at: 'session' }, DEFAULTS)).toBe('bw.town')
    expect(musicNow({ at: 'session', pick: 'bw.cave' }, DEFAULTS)).toBe('bw.cave')
    expect(musicNow({ at: 'session', pick: SILENCE }, DEFAULTS)).toBe(SILENCE)
  })

  it("starts a fight with the wild battle's, which the game master may change, whatever played before", () => {
    expect(musicNow({ at: 'session', pick: 'bw.cave', fight: {} }, DEFAULTS)).toBe('bw.wild')
    expect(musicNow({ at: 'session', pick: 'bw.cave', fight: { pick: 'bw.gym' } }, DEFAULTS)).toBe('bw.gym')
  })

  it('plays the victory once the fight is won, ends the music of a fight not won, and gives the session its pick back after', () => {
    expect(musicNow({ at: 'session', pick: 'bw.cave', fight: { pick: 'bw.gym', end: 'won' } }, DEFAULTS)).toBe('bw.victory')
    expect(musicNow({ at: 'session', pick: 'bw.cave', fight: { end: 'lost' } }, DEFAULTS)).toBe(SILENCE)
    expect(musicNow({ at: 'session', pick: 'bw.cave' }, DEFAULTS)).toBe('bw.cave')
  })

  it('plays the evolution’s while a Pokémon evolves, whatever was picked', () => {
    expect(musicNow({ at: 'session', pick: 'bw.cave', evolving: true }, DEFAULTS)).toBe('bw.evolution')
  })
})
