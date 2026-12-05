import { describe, expect, it } from 'vitest'
import { SESSION_VERSION, decodeGuestMessage, decodeHostMessage, encodeMessage, withoutFightPick } from './session'

describe('the messages of a session', () => {
  it('are refused as from another version when older, as when newer', () => {
    const hello = { ...(encodeMessage({ t: 'hello' }) as object) }
    expect(decodeGuestMessage({ ...hello, p: SESSION_VERSION - 1 })).toEqual({ ok: false, reason: 'version' })
    expect(decodeGuestMessage({ ...hello, p: SESSION_VERSION + 1 })).toEqual({ ok: false, reason: 'version' })
    expect(decodeHostMessage({ ...(encodeMessage({ t: 'waiting' }) as object), p: SESSION_VERSION - 1 })).toEqual({ ok: false, reason: 'version' })
  })
})

describe('the game master’s music, as it travels (decision 456)', () => {
  const music = (session: unknown) => decodeHostMessage({ p: SESSION_VERSION, t: 'music', music: { session } })

  it('names a track by where it comes from and its name, or silence', () => {
    expect(music('bw.pokemon-center').ok).toBe(true)
    expect(music('showdown.bw2-kanto-gym-leader').ok).toBe(true)
    expect(music('silence').ok).toBe(true)
  })

  it('is not heard when it names anything else', () => {
    for (const odd of ['Pokémon Center', 'bw.', '.center', 'https://elsewhere.example/a.mp3', '../music.mp3', 'bw.' + 'a'.repeat(90), 7]) expect(music(odd)).toEqual({ ok: false, reason: 'malformed' })
  })

  it('drops the fight’s pick and keeps the session’s', () => {
    expect(withoutFightPick({ session: 'bw.route-1', fight: 'silence' })).toEqual({ session: 'bw.route-1' })
    expect(withoutFightPick(undefined)).toBeUndefined()
  })
})
