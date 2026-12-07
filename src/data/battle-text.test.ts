import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const TEXT = { source: 'test', messages: {}, states: {}, itemGrammar: {} }

/** The loader as a visit first finds it: nothing fetched yet. */
async function freshLoader(): Promise<typeof import('./battle-text')> {
  vi.resetModules()
  return import('./battle-text')
}

describe('the battle messages', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(JSON.stringify(TEXT)))))
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('are given at once once they have come, so that a fight that starts then waits for nothing (decision 527)', async () => {
    const loader = await freshLoader()
    expect(loader.battleTextLoaded()).toBeUndefined()
    await loader.loadBattleText()
    expect(loader.battleTextLoaded()).toEqual(TEXT)
  })

  it('are asked for again after a failed load, and are not given meanwhile', async () => {
    const loader = await freshLoader()
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('', { status: 503 }))))
    await expect(loader.loadBattleText()).rejects.toThrow('503')
    expect(loader.battleTextLoaded()).toBeUndefined()
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(JSON.stringify(TEXT)))))
    await expect(loader.loadBattleText()).resolves.toEqual(TEXT)
  })
})
