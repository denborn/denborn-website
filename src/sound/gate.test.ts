import { describe, expect, it } from 'vitest'
import { awaitsGesture, fateOf } from './gate'

describe('when a sound may be heard', () => {
  it('plays everything while the audio runs and the page shows', () => {
    expect(fateOf('sound', { audio: 'running', hidden: false })).toBe('play')
    expect(fateOf('music', { audio: 'running', hidden: false })).toBe('play')
  })

  it('drops a sound asked before the first tap, during a call or while hidden, and holds the music', () => {
    for (const gate of [
      { audio: 'suspended', hidden: false },
      { audio: 'interrupted', hidden: false },
      { audio: 'running', hidden: true },
    ] as const) {
      expect(fateOf('sound', gate)).toBe('drop')
      expect(fateOf('music', gate)).toBe('hold')
    }
  })

  it('plays nothing where the browser has no audio, or has closed it', () => {
    for (const audio of ['unavailable', 'closed'] as const) {
      expect(fateOf('music', { audio, hidden: false })).toBe('drop')
      expect(awaitsGesture({ audio, hidden: false })).toBe(false)
    }
  })

  it('waits for a tap whenever the audio stopped and the page shows', () => {
    expect(awaitsGesture({ audio: 'suspended', hidden: false })).toBe(true)
    expect(awaitsGesture({ audio: 'interrupted', hidden: false })).toBe(true)
    expect(awaitsGesture({ audio: 'suspended', hidden: true })).toBe(false)
    expect(awaitsGesture({ audio: 'running', hidden: false })).toBe(false)
  })
})
