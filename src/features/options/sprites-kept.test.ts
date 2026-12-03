import { describe, expect, it } from 'vitest'
import { pickSpritesKept } from './sprites-kept'

describe('which sprites the device keeps for offline use', () => {
  it('are as the device chose, and those of what it plays when it chose nothing or something else', () => {
    expect(pickSpritesKept('all')).toBe('all')
    expect(pickSpritesKept('played')).toBe('played')
    expect(pickSpritesKept(null)).toBe('played')
    expect(pickSpritesKept('some')).toBe('played')
  })
})
