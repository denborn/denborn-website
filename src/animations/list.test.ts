import { describe, expect, it, vi } from 'vitest'
import { loadAnimationList } from './list'

/** A made-up list, as the pin writes one. */
const LIST = {
  version: 'made-up',
  animations: { 'Move:MADEUP': '/animations/data/move-madeup.json' },
  sheets: { 'made-up~h20': { url: '/animations/sheets/made-up~h20.png', width: 960, height: 192 } },
  sounds: { 'made-up-hit': '/animations/sounds/made-up-hit.wav' },
  pictures: { 'weather-madeup': '/animations/pictures/weather-madeup.jpg' },
  bw: {
    moves: { madeup: '/animations/bw/moves/madeup.json' },
    particles: { '7': { url: '/animations/bw/particles/7.json', picture: '/animations/bw/particles/7.png' } },
    backgrounds: {},
    paletteAnimations: {},
  },
  aliases: { maxmadeup: 'madeup' },
}
/** A fetch that answers with this body: only what the loader reads of a response, `ok` and `json`. */
const answering = (body: unknown, ok = true): typeof fetch => (() => Promise.resolve({ ok, json: () => Promise.resolve(body) } as Response))

describe("the animations' list", () => {
  it('is read and checked once', async () => {
    let asked = 0
    const fetcher: typeof fetch = (...args) => {
      asked += 1
      return answering(LIST)(...args)
    }
    expect(await loadAnimationList(fetcher)).toEqual(LIST)
    expect(await loadAnimationList(fetcher)).toEqual(LIST)
    expect(asked).toBe(1)
  })
})

describe("the animations' list that cannot be had", () => {
  it('is no animation, and is asked for again the next time', async () => {
    // A fresh copy of the module: the list read by the test above is kept by its own.
    vi.resetModules()
    const { loadAnimationList: load, NO_ANIMATIONS: none } = await import('./list')
    expect(await load(answering(undefined, false))).toBe(none)
    expect(await load(answering({ ...LIST, sounds: { bad: 'https://elsewhere.example/x.wav' } }))).toBe(none)
    expect(await load(answering(LIST))).toEqual(LIST)
  })
})

describe("a list pinned before Showdown's pictures", () => {
  it('reads as having none', async () => {
    vi.resetModules()
    const { loadAnimationList: load } = await import('./list')
    const older: Partial<typeof LIST> = { ...LIST }
    delete older.pictures
    expect((await load(answering(older))).pictures).toEqual({})
  })
})

describe("a list pinned before Black and White's own animations", () => {
  it('has none of them', async () => {
    vi.resetModules()
    const { loadAnimationList: load } = await import('./list')
    const older: Partial<typeof LIST> = { ...LIST }
    delete older.bw
    expect((await load(answering(older))).bw).toEqual({ moves: {}, particles: {}, backgrounds: {}, paletteAnimations: {} })
  })
})

describe('a list pinned before the Max Moves', () => {
  it('has no move playing another', async () => {
    vi.resetModules()
    const { loadAnimationList: load } = await import('./list')
    const older: Partial<typeof LIST> = { ...LIST }
    delete older.aliases
    expect((await load(answering(older))).aliases).toEqual({})
  })
})
