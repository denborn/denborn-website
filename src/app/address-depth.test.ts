import { describe, expect, it } from 'vitest'
import { addressDepth } from './address-depth'

describe('how far in an address is', () => {
  it('counts the parts of its path', () => {
    expect(addressDepth('/', '')).toBe(0)
    expect(addressDepth('/characters', '')).toBe(1)
    expect(addressDepth('/characters/abc/points', '')).toBe(3)
  })

  it('counts a view of a session as a step further in, and a teammate’s sheet as one more', () => {
    const hub = addressDepth('/session/C6Z7JU', '')
    expect(addressDepth('/session/C6Z7JU', '?open=bag')).toBe(hub + 1)
    expect(addressDepth('/session/C6Z7JU', '?open=sheet&of=abc')).toBe(hub + 2)
  })

  it('counts nothing for a query that names no view, or names one with nothing', () => {
    const hub = addressDepth('/session/C6Z7JU', '')
    expect(addressDepth('/session/C6Z7JU', '?open=')).toBe(hub)
    expect(addressDepth('/session/C6Z7JU', '?utm=news')).toBe(hub)
  })
})
