import { describe, expect, it } from 'vitest'
import { type FightPart, awayOf, fightEntry, passagesOf, reversed, showsIn } from './screen-motion'

/** A screen 400 wide and 300 high, 50 from the left of the page and 100 from its top. */
const screen = { left: 50, right: 450, top: 100, bottom: 400 }

describe('where a piece waits while it is out of the screen', () => {
  const row = { left: 60, right: 440, top: 200, bottom: 240 }

  it('a row is out by the side it is told, far enough for none of it to show', () => {
    expect(awayOf(row, screen, 1, false)).toEqual({ x: 390, y: 0 })
    expect(row.left + awayOf(row, screen, 1, false).x).toBe(screen.right)
    expect(row.right + awayOf(row, screen, -1, false).x).toBe(screen.left)
  })

  it('a button is out by the side it is nearest to, whichever side the rows go by', () => {
    const onTheLeft = { left: 60, right: 160, top: 350, bottom: 394 }
    const onTheRight = { left: 340, right: 440, top: 350, bottom: 394 }
    for (const side of [1, -1] as const) {
      expect(onTheLeft.right + awayOf(onTheLeft, screen, side, false).x).toBe(screen.left)
      expect(onTheRight.left + awayOf(onTheRight, screen, side, false).x).toBe(screen.right)
    }
  })

  it('a narrow piece in the very middle goes by the side the rows go by', () => {
    const middle = { left: 200, right: 300, top: 200, bottom: 240 }
    expect(awayOf(middle, screen, 1, false).x).toBeGreaterThan(0)
    expect(awayOf(middle, screen, -1, false).x).toBeLessThan(0)
  })

  it('a title is out over the top edge, straight up', () => {
    const title = { left: 50, right: 450, top: 100, bottom: 130 }
    expect(awayOf(title, screen, 1, true)).toEqual({ x: 0, y: -30 })
    // Lower down, it still clears the edge.
    expect(awayOf({ ...title, top: 150, bottom: 180 }, screen, -1, true)).toEqual({ x: 0, y: -80 })
  })
})

describe('which pieces move', () => {
  it('one that shows in the screen, even in part', () => {
    expect(showsIn({ left: 60, right: 440, top: 380, bottom: 420 }, screen)).toBe(true)
  })

  it('not one scrolled out of the screen, nor one that takes no room', () => {
    expect(showsIn({ left: 60, right: 440, top: 400, bottom: 440 }, screen)).toBe(false)
    expect(showsIn({ left: 60, right: 440, top: 40, bottom: 100 }, screen)).toBe(false)
    expect(showsIn({ left: 60, right: 60, top: 200, bottom: 240 }, screen)).toBe(false)
  })
})

describe('how the two screens change', () => {
  it('moves nothing by a backdrop on the screens a visit opens on', () => {
    expect(passagesOf(1, undefined, { top: 'den', bottom: 'black' })).toEqual({ top: { direction: 1, wipe: false }, bottom: { direction: 1, wipe: false } })
  })

  it('flies the pieces where the backdrop stays and sweeps the stripes where it changes, each screen on its own', () => {
    const { top, bottom } = passagesOf(-1, { top: 'den', bottom: 'black' }, { top: 'den', bottom: 'den' })
    expect(top).toEqual({ direction: -1, wipe: false })
    expect(bottom).toEqual({ direction: -1, wipe: true })
  })

  it('opens the Pokédex on both screens together, each waiting for the other', () => {
    const { top, bottom } = passagesOf(1, { top: 'den', bottom: 'den' }, { top: 'dex', bottom: 'dex' })
    expect(top).toEqual({ direction: 1, wipe: false, dex: 'open' })
    expect(bottom).toEqual({ direction: 1, wipe: false, dex: 'open' })
  })

  it('brings a session’s own screen under the den’s light where its backdrop stays: after the choice (decision 377)', () => {
    const hub = { top: 'den', bottom: 'den', arrival: 'light' as const }
    const { top, bottom } = passagesOf(1, { top: 'den', bottom: 'den' }, hub)
    expect(bottom).toEqual({ direction: 1, wipe: false, pour: true })
    // The den above carries on.
    expect(top).toEqual({ direction: 1, wipe: false })
  })

  it('brings it as any other screen from another backdrop: no light back from the Pokédex, the options, a session reached again, or on the screens a visit opens on', () => {
    const hub = { top: 'den', bottom: 'den', arrival: 'light' as const }
    // Back from a sheet: the Pokédex shuts on both screens.
    const fromSheet = passagesOf(-1, { top: 'dex', bottom: 'dex' }, hub)
    expect(fromSheet.top).toEqual({ direction: -1, wipe: false, dex: 'shut' })
    expect(fromSheet.bottom).toEqual({ direction: -1, wipe: false, dex: 'shut' })
    // Back from the options: the stripes.
    expect(passagesOf(-1, { top: 'den', bottom: 'black' }, hub).bottom).toEqual({ direction: -1, wipe: true })
    // A session come back to after a reload: out of the flood.
    expect(passagesOf(1, { top: 'den', bottom: 'flood' }, hub).bottom).toEqual({ direction: 1, wipe: true, flood: 'out' })
    expect(passagesOf(1, undefined, hub).bottom).toEqual({ direction: 1, wipe: false })
  })

  it('pours no light on a screen that leaves it: the choice comes back piece by piece, and a fight still takes both screens', () => {
    const hub = { top: 'den', bottom: 'den', arrival: 'light' as const }
    expect(passagesOf(-1, hub, { top: 'den', bottom: 'den' }).bottom).toEqual({ direction: -1, wipe: false })
    const fight = passagesOf(1, hub, { top: 'scene', bottom: 'black', enters: true })
    expect(fight.top).toEqual({ direction: 1, wipe: true, trap: true })
    expect(fight.bottom).toEqual({ direction: 1, wipe: true, trap: true })
  })

  it('has a fight take both screens by its slabs where it is entered, whatever they showed and whatever it opens on (decision 362)', () => {
    for (const from of [
      { top: 'den', bottom: 'dex' },
      { top: 'dex', bottom: 'dex' },
      { top: 'den', bottom: 'black' },
      { top: 'scene', bottom: 'black' },
    ]) {
      // On its commands, or on a list for a player who has nothing to choose.
      for (const opensOn of ['touch', 'black']) {
        const { top, bottom } = passagesOf(1, from, { top: 'scene', bottom: opensOn, enters: true })
        expect(top).toEqual({ direction: 1, wipe: true, trap: true })
        expect(bottom).toEqual({ direction: 1, wipe: true, trap: true })
      }
    }
  })

  it('changes a fight’s screens as any others once it is entered (decision 376)', () => {
    const commands = { top: 'scene', bottom: 'touch' }
    const list = { top: 'scene', bottom: 'black' }
    // From the commands to the moves, the pieces fly; to a list and back, the stripes sweep the bottom screen.
    expect(passagesOf(1, commands, commands)).toEqual({ top: { direction: 1, wipe: false }, bottom: { direction: 1, wipe: false } })
    expect(passagesOf(1, commands, list).bottom).toEqual({ direction: 1, wipe: true })
    expect(passagesOf(-1, list, commands).bottom).toEqual({ direction: -1, wipe: true })
  })

  it('takes nothing by the slabs out of a fight, nor for a touch screen where no fight is entered', () => {
    const out = passagesOf(-1, { top: 'scene', bottom: 'touch' }, { top: 'den', bottom: 'dex' })
    expect(out.top).toEqual({ direction: -1, wipe: true })
    expect(out.bottom).toEqual({ direction: -1, wipe: false, dex: 'open' })
    const board = passagesOf(1, { top: 'den', bottom: 'black' }, { top: 'scene', bottom: 'touch' })
    expect(board.top.trap ?? board.bottom.trap).toBeUndefined()
  })

  it('goes back the way it came when a screen is called back before it is out', () => {
    expect(reversed({ direction: 1, wipe: false, dex: 'open' })).toEqual({ direction: -1, wipe: false, dex: 'shut' })
    expect(reversed({ direction: 1, wipe: false, pour: true })).toEqual({ direction: -1, wipe: false, pour: true })
    expect(reversed({ direction: 1, wipe: true, trap: true })).toEqual({ direction: -1, wipe: true, trap: true })
    expect(reversed({ direction: 1, wipe: true, flood: 'in' })).toEqual({ direction: -1, wipe: true, flood: 'out' })
  })

  it('floods the bottom screen while a session is reached, and brings what comes next back from the flood (decision 374)', () => {
    // The code's screen goes to the colour; the top one, the den, carries on.
    const reaching = passagesOf(1, { top: 'den', bottom: 'den' }, { top: 'den', bottom: 'flood' })
    expect(reaching.bottom).toEqual({ direction: 1, wipe: true, flood: 'in' })
    expect(reaching.top).toEqual({ direction: 1, wipe: false })
    // Whatever comes next comes back from it: the waiting room, the code again, or the hub of a session come back to.
    for (const next of ['den', 'dex', 'black']) expect(passagesOf(1, { top: 'den', bottom: 'flood' }, { top: 'den', bottom: next }).bottom).toEqual({ direction: 1, wipe: true, flood: 'out' })
    // A fight that starts meanwhile takes the screens its own way.
    expect(passagesOf(1, { top: 'den', bottom: 'flood' }, { top: 'scene', bottom: 'touch', enters: true }).bottom.trap).toBe(true)
  })
})

/** For each page a visit shows one after the other, by what its screens are to a fight (nothing for most), whether a fight is entered there. */
function entries(parts: readonly (FightPart | undefined)[]): boolean[] {
  let entered = false
  return parts.map((part) => {
    const entry = fightEntry(entered, part)
    entered = entry.entered
    return entry.enters
  })
}

describe('where a fight is entered', () => {
  it('where it first shows, once it started while the device looked on: launched by the game master, come to a player in the session (decision 362)', () => {
    expect(entries(['none', 'started'])).toEqual([false, true])
    // Shown first on the screens of what it still waits for, then on its own: entered once.
    expect(entries(['none', 'started', 'started'])).toEqual([false, true, false])
  })

  it('never again after pages opened while it goes on, the music or an encounter prepared meanwhile, however many (decision 527)', () => {
    expect(entries(['none', 'started', undefined, 'started'])).toEqual([false, true, false, false])
    expect(entries(['none', 'started', undefined, undefined, undefined, 'started'])).toEqual([false, true, false, false, false, false])
  })

  it('where the next fight that starts first shows, once the session’s screens showed none under way', () => {
    expect(entries(['none', 'started', 'none', 'started'])).toEqual([false, true, false, true])
    // Launched while the game master was on another page: entered when they come back to it.
    expect(entries(['none', undefined, 'started'])).toEqual([false, false, true])
    // A session left and joined again, or hosted again: its screens show none under way.
    expect(entries(['none', 'started', 'none', undefined, 'none', 'started'])).toEqual([false, true, false, false, false, true])
  })

  it('never for a fight found under way, after a reload or on joining, nor after a page opened during it (decision 528)', () => {
    expect(entries([undefined, 'none', 'found', undefined, 'found'])).toEqual([false, false, false, false, false])
    // The next one to start is entered.
    expect(entries(['none', 'found', 'none', 'started'])).toEqual([false, false, false, true])
  })
})
