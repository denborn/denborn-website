import { describe, expect, it } from 'vitest'
import { together } from './engine/together'

describe("the format's groups of overrides and handlers", () => {
  it('are put together, each keeping what it defines', () => {
    const first = { onFaint: () => 'first' }
    const second = { onBegin: () => 'second', runAction: () => 'third' }
    expect(together(first, second)).toEqual({ ...first, ...second })
  })

  it('may define a name every object has', () => {
    const named = { toString: () => 'a Pokémon by its id' }
    expect(together(named)).toEqual(named)
  })

  it('are refused when two of them define the same name, which the engine would keep only one of', () => {
    expect(() => together({ onFaint: () => 'agony' }, { onBegin: () => 'setup' }, { onFaint: () => 'feature' })).toThrow(/"onFaint"/)
  })
})
