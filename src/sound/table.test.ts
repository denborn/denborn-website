import { describe, expect, it } from 'vitest'
import { JINGLES } from './cues'
import { soundOf } from './table'

describe('which sound answers what happened', () => {
  it("answers the interface's cues at the interface's volume", () => {
    for (const cue of ['press', 'back', 'cursor', 'pick', 'open', 'close', 'refused'] as const) expect(soundOf({ cue }).kind).toBe('interface')
  })

  it("plays the jingles at the music's volume, as pieces the music pauses for", () => {
    for (const jingle of JINGLES) {
      const sound = soundOf({ cue: 'jingle', jingle })
      expect(sound.kind).toBe('music')
      expect('jingle' in sound).toBe(true)
    }
  })

  it("answers a cry by the species' own, lowered as asked, at the cries' volume", () => {
    expect(soundOf({ cue: 'cry', species: 'pikachualola', lowered: true })).toEqual({ kind: 'cries', cry: 'pikachualola', lowered: true })
  })

  it("answers a fight's sounds and the thunder at the effects' volume, each hit by how it landed", () => {
    const hits = (['normal', 'super', 'weak'] as const).map((effect) => soundOf({ cue: 'hit', effect }))
    expect(new Set(hits.map((hit) => ('file' in hit ? hit.file : undefined))).size).toBe(3)
    for (const sound of [...hits, soundOf({ cue: 'faint' }), soundOf({ cue: 'statUp' }), soundOf({ cue: 'statDown' }), soundOf({ cue: 'thunder' })]) expect(sound.kind).toBe('effects')
  })
})
