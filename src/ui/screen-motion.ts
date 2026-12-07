/**
 * How a screen of the frame goes and the next one comes (decisions 218 and
 * 219). Nothing fades: things move, as in the games.
 *
 * Where the backdrop stays the same, the pieces fly. A screen's title goes up
 * over the top edge; each row goes out by the side the person is heading
 * away from, and each button by the side it is nearest to. The next screen's
 * pieces come in the same way, one after the other from the top down. This is
 * the games' battle menu, where the commands fly out and the moves fly in.
 *
 * Where the backdrop itself changes, black stripes sweep in from both sides,
 * close over the screen, and sweep on off the next one: the stripes before a
 * fight.
 *
 * Into the Pokédex and out of it (decision 287), the Pokédex itself comes in
 * the stripes' place. Shut, it rises onto the bottom screen; its lid rises
 * onto the top one; then its two shutters part on both, and the Pokédex is
 * open. Going out, the shutters close and the Pokédex goes back down.
 *
 * A fight takes both screens another way (decision 362), as the games do on
 * two screens: black slabs close on the top one, one after the other, winding
 * in to its middle (`trap.ts`), while the bottom one goes to black, quickly;
 * then both come back from black onto the fight. This one change of screen
 * fades, by the owner's ruling: to one colour, then out of it. It is played
 * once, as the fight starts: inside a fight its screens change as any other
 * page's do (decision 376).
 *
 * So does the bottom screen while a session is reached (decision 374): as the
 * den bursts over the top one, the bottom one goes to the burst's red; it
 * stays that red for as long as the session takes to reach; then what comes
 * next comes back from it, as the burst draws back.
 *
 * A player let into a session (decision 377): the den's light pours down the
 * bottom screen in squares over the choice, and breaks up over the session's
 * own screen (`pour.ts`). The backdrop stays, the den's inside; the light
 * comes in the pieces' place.
 *
 * Denborn's own timings; only `translate` moves, so that a piece's own
 * transform, if it has one, is left alone.
 */
import { animate } from 'motion/mini'
import { BURST } from './burst'
import { DURATION, EASE, SCREEN } from './motion'
import { pourOver } from './pour-cover'
import { TRAP } from './trap'

/** A screen going to the flood's colour and coming back from it (decision 374), in seconds: as long as the burst over the den takes to cover it, and to draw back. */
export const FLOOD = { close: BURST.surge / 1000, open: BURST.recede / 1000 } as const

/** How a screen is left for the next. */
export interface Passage {
  /** 1: further in. Rows leave by the left and come from the right. -1: back out, the other way round. */
  direction: 1 | -1
  /** The backdrop changes: the stripes, in place of the pieces. */
  wipe: boolean
  /** The backdrop changes to the Pokédex's, or from it: the Pokédex opens, or shuts, in place of the stripes. */
  dex?: 'open' | 'shut'
  /** A fight takes the screen (decision 362): the slabs close on the top one while the bottom one goes to black, and both come back from black on the fight, in place of the stripes. */
  trap?: boolean
  /**
   * A session is being reached (decision 374), in place of the stripes. `in`: the screen that goes is covered by the flood's
   * colour, and the one that comes is that colour already. `out`: the flooded screen goes at once, and the one that comes
   * comes back from the colour.
   */
  flood?: 'in' | 'out'
  /** A player is let into a session (decision 377): the den's light pours over the screen that goes and breaks up over the one that comes, in place of the pieces. */
  pour?: boolean
}

/** Which of the two screens a layer is on: the Pokédex comes onto the bottom one first. */
export type ScreenPlace = 'top' | 'bottom'

/** The same change of screen the other way round: what a screen called back before it was out comes in by. */
export function reversed(passage: Passage): Passage {
  const back: Passage = { direction: passage.direction === 1 ? -1 : 1, wipe: passage.wipe }
  if (passage.dex) back.dex = passage.dex === 'open' ? 'shut' : 'open'
  if (passage.trap) back.trap = true
  if (passage.flood) back.flood = passage.flood === 'in' ? 'out' : 'in'
  if (passage.pour) back.pour = true
  return back
}

/** What the two screens look like, as far as a change of screen can tell: each one's backdrop, and whether a fight is on them. */
export interface Looks {
  top: string
  bottom: string
  /** A fight is entered on them: they are the first shown of a fight that started on this device (decisions 362 and 527). */
  enters?: boolean
  /** How the bottom screen asks to come when its backdrop stays: under the den's light (decision 377). */
  arrival?: 'light'
}

/** The Pokédex's backdrop (decision 287): a screen that changes to it or from it is not swept by the stripes. */
const DEX_LOOK = 'dex'
/** The backdrop of a screen while a session is reached (decision 374): one colour, the burst's red. */
const FLOOD_LOOK = 'flood'

/**
 * How one screen changes: its pieces fly where the backdrop stays, it goes to the flood's colour or comes back from it where a
 * session is reached, the Pokédex opens or shuts where the backdrop is its own, and the stripes sweep for any other change of
 * backdrop.
 */
function passageOf(direction: 1 | -1, from: string | undefined, to: string): Passage {
  if (from === undefined || from === to) return { direction, wipe: false }
  if (to === FLOOD_LOOK) return { direction, wipe: true, flood: 'in' }
  if (from === FLOOD_LOOK) return { direction, wipe: true, flood: 'out' }
  if (to === DEX_LOOK) return { direction, wipe: false, dex: 'open' }
  if (from === DEX_LOOK) return { direction, wipe: false, dex: 'shut' }
  return { direction, wipe: true }
}

/**
 * What a page's screens are to a fight: its own, of a fight that started
 * while this device looked on (a launch on the game master's, a fight that
 * came to a player in the session) or of one it found under way (after a
 * reload, on joining); or a session's own with no fight under way. Any other
 * page's screens say nothing: a page opened during a fight is neither.
 */
export type FightPart = 'started' | 'found' | 'none'

/**
 * Whether a fight is entered on the screens a page now shows, and whether
 * one is entered and still under way once they show. A fight that started
 * is entered where its screens first show, and only there: not again after
 * a page opened while it goes on, the game master's music or an encounter
 * prepared meanwhile (decision 527). A fight found under way is not entered
 * at all (decision 528). A session's screens with no fight under way end the
 * last one.
 */
export function fightEntry(entered: boolean, part: FightPart | undefined): { enters: boolean; entered: boolean } {
  switch (part) {
    case 'started':
      return { enters: !entered, entered: true }
    case 'found':
      return { enters: false, entered: true }
    case 'none':
      return { enters: false, entered: false }
    case undefined:
      return { enters: false, entered }
  }
}

/**
 * How each of the two screens changes, from what they looked like to what
 * they look like now. A fight takes both its own way where it is entered,
 * whatever either showed and whatever the fight's bottom screen opens on.
 * Inside a fight, from its commands to a list and back, or to a page opened
 * over it and back, nothing is taken again (decision 376). Otherwise each
 * screen changes on its own. A bottom screen that asks to come under the
 * den's light does so where its backdrop stays (a session's own screen after
 * the choice, decision 377); from any other backdrop it comes as that change
 * of backdrop has it.
 */
export function passagesOf(direction: 1 | -1, from: Looks | undefined, to: Looks): { top: Passage; bottom: Passage } {
  if (from && to.enters === true) {
    const taken: Passage = { direction, wipe: true, trap: true }
    return { top: taken, bottom: taken }
  }
  const top = passageOf(direction, from?.top, to.top)
  if (from && to.arrival === 'light' && from.bottom === to.bottom) return { top, bottom: { direction, wipe: false, pour: true } }
  return { top, bottom: passageOf(direction, from?.bottom, to.bottom) }
}

/** A box on the page, as the browser measures it. */
export interface Box {
  left: number
  right: number
  top: number
  bottom: number
}

/**
 * What moves piece by piece, in the kit's own layouts: a page's title, its
 * tabs, its rows and its foot's buttons; the main menu's buttons and its
 * notice; the battle's commands, moves, lists and plan. A screen with none of
 * these moves the things it holds whole. The strip across a fight's touch
 * screen is no piece: it is the same on the screen that goes and on the one
 * that comes, and stays where it is.
 *
 * A piece that goes out by a side must not be a child of something that
 * scrolls: out by the right, it would make that thing scroll sideways to it
 * when the browser is asked to bring it into view (a press on it, the focus),
 * and nothing would scroll it back. So a page's rows, tabs and foot buttons
 * are children of boxes that cut off what is beside them (`overflow-x: clip`
 * in kit.css), and a list that scrolls inside a screen moves whole.
 */
const PIECES = [
  '.dn-step',
  '.dn-stack > *',
  '.dn-menu__grid > *',
  '.dn-menu__notice',
  '.dn-lineup > *',
  '.dn-commands > :not(.dn-topstrip)',
  '.dn-moves__grid > *',
  '.dn-moves__foot',
  '.dn-moves > .dn-command',
  '.dn-roster__title',
  '.dn-roster__list',
  '.dn-ask > *',
  '.dn-field__line',
  '.dn-field__ground',
  '.dn-effects__list',
  '.dn-effects__empty',
  '.dn-card > *',
  '.dn-carousel > .dn-note',
  '.dn-carousel__side > *',
  '.dn-carousel__sides > .dn-showcase',
  '.dn-carousel > .dn-strip-frame',
  '.dn-import__keys > *',
  '.dn-import__link',
  '.dn-import__camera',
  '.dn-import > .dn-note',
  '.dn-scene__box',
  '.dn-scene__message',
  '.dn-foot > *',
  '.dn-dex-body > *',
  '.dn-dex-foot > *',
  '.dn-tray',
  '.dn-hub > :not(.dn-topstrip)',
  '.dn-popup',
  '.dn-roster__foot > *',
  '.dn-field__foot > *',
  '.dn-effects__back',
].join(', ')

/** A piece that goes up over the top edge, not out by a side. */
const TITLE = '.dn-step'

/** A piece at least this much of the screen's width is a row: it goes by the passage's side, not by its nearest one. */
const ROW = 0.6

/** No more pieces than this move one after the other: a screen shows no more at once, and the wait would be long. The game master's commands are the most: the strip, three tiles above, the two orders around FIGHT, three tiles below. */
const MOST = 12

/**
 * How far from its place a piece is while it is out of the screen, in pixels
 * across and down. `side` is the side a row is out by: 1 the right, -1 the
 * left. A title is out over the top; a button, or anything narrower than a
 * row, is out by the side it is nearest to.
 */
export function awayOf(piece: Box, screen: Box, side: 1 | -1, title: boolean): { x: number; y: number } {
  if (title) return { x: 0, y: screen.top - piece.bottom }
  const middle = (piece.left + piece.right) / 2 - (screen.left + screen.right) / 2
  const row = piece.right - piece.left >= ROW * (screen.right - screen.left)
  const by = row || middle === 0 ? side : middle > 0 ? 1 : -1
  return { x: by === 1 ? screen.right - piece.left : screen.left - piece.right, y: 0 }
}

/** Whether any of a piece shows inside the screen. */
export function showsIn(piece: Box, screen: Box): boolean {
  return piece.right > piece.left && piece.bottom > piece.top && piece.bottom > screen.top && piece.top < screen.bottom && piece.right > screen.left && piece.left < screen.right
}

function piecesOf(layer: HTMLElement, screen: Box): HTMLElement[] {
  const listed = [...layer.querySelectorAll<HTMLElement>(PIECES)].filter((piece) => !piece.parentElement?.closest(PIECES))
  const whole = [...(layer.querySelector('.dn-screen__stage')?.children ?? [])].filter((held) => held instanceof HTMLElement)
  return (listed.length > 0 ? listed : whole).filter((piece) => showsIn(piece.getBoundingClientRect(), screen)).slice(0, MOST)
}

/** Waits for moves to end, however they end, and no longer than they should take: a move cut short must not hold a screen back. */
async function ended(moves: readonly Promise<unknown>[], seconds: number): Promise<void> {
  await Promise.race([Promise.allSettled(moves), new Promise((resolve) => setTimeout(resolve, seconds * 1000 + 100))])
}

async function fly(layer: HTMLElement, side: 1 | -1, coming: boolean): Promise<void> {
  // A blank screen has nothing to bring in: what it holds takes a press from the first moment (TOUCH TO START).
  if (coming && layer.querySelector('.dn-screen--blank')) return
  const screen = layer.getBoundingClientRect()
  const pieces = piecesOf(layer, screen)
  const length = coming ? DURATION.move : DURATION.quick
  const gap = coming ? SCREEN.piece : SCREEN.pieceOut
  const moves = pieces.map((piece, index) => {
    const away = awayOf(piece.getBoundingClientRect(), screen, side, piece.matches(TITLE))
    const out = `${away.x}px ${away.y}px`
    return animate(piece, { translate: coming ? [out, '0px 0px'] : ['0px 0px', out] }, { duration: length, delay: index * gap, ease: coming ? EASE.out : EASE.in }).finished
  })
  await ended(moves, length + pieces.length * gap)
  if (!coming) return
  // A piece that has come is left as its own style has it. One that has gone stays out until its screen is taken away.
  for (const piece of pieces) piece.style.removeProperty('translate')
}

/** The stripes: the odd ones come from the left and go on to the right, the even ones the other way. */
async function sweep(layer: HTMLElement, closing: boolean): Promise<void> {
  const stripes = [...layer.querySelectorAll<HTMLElement>('.dn-dual__stripe')]
  const moves = stripes.map((stripe, index) => {
    const from = index % 2 === 0 ? -1 : 1
    const path = closing ? [`${from * 101}% 0px`, '0% 0px'] : ['0% 0px', `${-from * 101}% 0px`]
    return animate(stripe, { translate: path }, { duration: DURATION.quick, delay: index * SCREEN.stripe, ease: closing ? EASE.out : EASE.in }).finished
  })
  await ended(moves, DURATION.quick + stripes.length * SCREEN.stripe)
  // Once open, a stripe is out of the screen again, where its own style keeps it.
  if (!closing) for (const stripe of stripes) stripe.style.removeProperty('translate')
}

/** The Pokédex over a layer: the box that rises and goes down, and its two shutters. */
function dexOf(layer: HTMLElement): { box: HTMLElement; shutters: HTMLElement[] } | undefined {
  const box = layer.querySelector<HTMLElement>('.dn-dual__dex')
  return box ? { box, shutters: [...box.querySelectorAll<HTMLElement>('.dn-dual__shutter')] } : undefined
}

const SHUT = '0% 0%'
/** Out of the screen, under its bottom edge: where the Pokédex comes from and goes back to. */
const UNDER = '0% 101%'

/** The shutters, both at once: the left one out by the left and the right one by the right, or back. */
function shutters(parts: readonly HTMLElement[], parting: boolean, delay: number): Promise<unknown>[] {
  return parts.map((part, index) => {
    const away = `${index === 0 ? -101 : 101}% 0%`
    return animate(part, { translate: parting ? [SHUT, away] : [away, SHUT] }, { duration: DURATION.quick, delay, ease: parting ? EASE.in : EASE.out }).finished
  })
}

/**
 * The screen that goes out as the Pokédex opens, or as it shuts. Opening: the
 * Pokédex, shut, rises over it; over the top screen it is the lid, which
 * rises once the Pokédex is up on the bottom one. Shutting: its shutters
 * close over it.
 */
async function dexCovers(layer: HTMLElement, dex: 'open' | 'shut', place: ScreenPlace): Promise<void> {
  const pokedex = dexOf(layer)
  if (!pokedex) return
  if (dex === 'open') {
    // The lid waits for the Pokédex to be up on the bottom screen.
    const wait = place === 'top' ? DURATION.move : 0
    const length = place === 'top' ? DURATION.quick : DURATION.move
    await ended([animate(pokedex.box, { translate: [UNDER, SHUT] }, { duration: length, delay: wait, ease: EASE.out }).finished], wait + length)
    return
  }
  pokedex.box.style.translate = SHUT
  await ended(shutters(pokedex.shutters, false, 0), DURATION.quick)
}

/**
 * The screen that comes as the Pokédex opens, or as it shuts. Opening: it is
 * behind the shutters, which part on both screens at the same moment; the
 * bottom one waits for the lid to be up. Shutting: the Pokédex, shut over it,
 * goes back down. Then the Pokédex is put back out of sight, where its own
 * style keeps it.
 */
async function dexUncovers(layer: HTMLElement, dex: 'open' | 'shut', place: ScreenPlace): Promise<void> {
  const pokedex = dexOf(layer)
  if (!pokedex) return
  pokedex.box.style.translate = SHUT
  if (dex === 'open') {
    // The bottom screen waits for the lid to be up on the top one.
    const wait = place === 'bottom' ? DURATION.quick : 0
    await ended(shutters(pokedex.shutters, true, wait), wait + DURATION.quick)
  } else {
    const length = place === 'bottom' ? DURATION.move : DURATION.quick
    await ended([animate(pokedex.box, { translate: [SHUT, UNDER] }, { duration: length, ease: EASE.in }).finished], length)
  }
  pokedex.box.style.removeProperty('translate')
  for (const shutter of pokedex.shutters) shutter.style.removeProperty('translate')
}

/** The slabs over a layer, in the order they close. */
function slabsOf(layer: HTMLElement): HTMLElement[] {
  return [...layer.querySelectorAll<HTMLElement>('.dn-dual__slab')]
}

/** A screen goes to one colour, or comes back from it, at an even pace: by a cover that is the whole screen. */
async function veil(whole: HTMLElement | undefined | null, going: boolean, seconds: number): Promise<void> {
  if (!whole) return
  // Before the first paint of a screen that comes: it is covered, not shown for a moment and then covered.
  if (!going) whole.style.opacity = '1'
  await ended([animate(whole, { opacity: going ? [0, 1] : [1, 0] }, { duration: seconds, ease: 'linear' }).finished], seconds)
  // Back from the colour, the cover is out of sight again, where its own style keeps it. Gone to it, it stays until its screen is taken away.
  if (going) whole.style.opacity = '1'
  else whole.style.removeProperty('opacity')
}

/** A screen goes to black, or comes back from it: by the last slab, which is the whole screen. */
function black(slabs: readonly HTMLElement[], going: boolean, seconds: number): Promise<void> {
  return veil(slabs.at(-1), going, seconds)
}

/**
 * A session being reached (decision 374). Into the flood: the screen that
 * goes is covered by its colour; the one that comes is that colour already,
 * and is simply there. Out of it: the flooded screen has nothing to take
 * away but what came over it meanwhile, which flies out; the screen that
 * comes comes back from the colour.
 */
function flood(layer: HTMLElement, way: 'in' | 'out', coming: boolean, direction: 1 | -1): Promise<void> {
  const cover = layer.querySelector<HTMLElement>('.dn-dual__flood')
  if (way === 'in') return coming ? Promise.resolve() : veil(cover, true, FLOOD.close)
  return coming ? veil(cover, false, FLOOD.open) : fly(layer, direction === 1 ? -1 : 1, false)
}

/**
 * A fight taking a screen (decisions 362 and 376), as the games do it on two
 * screens. Closing, on the top screen: each slab shows at its moment, at
 * once, the outer ones first, until the last shuts the middle; a slab is
 * there or it is not, put there by a timer with nothing in between. Closing,
 * on the bottom screen: it goes to black as the slabs start, quickly, and
 * stays black until they have closed, so that both screens open together.
 * Opening on the fight: both come back from black, as quickly.
 */
async function trap(layer: HTMLElement, closing: boolean, place: ScreenPlace): Promise<void> {
  const slabs = slabsOf(layer)
  if (!closing) return black(slabs, false, TRAP.fade)
  if (place === 'bottom') {
    await black(slabs, true, TRAP.fade)
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, TRAP.close - TRAP.fade) * 1000))
    return
  }
  const length = TRAP.close * 1000
  await new Promise<void>((resolve) => {
    let left = slabs.length
    if (left === 0) resolve()
    slabs.forEach((slab, index) => {
      setTimeout(
        () => {
          slab.style.opacity = '1'
          left -= 1
          if (left === 0) resolve()
        },
        (TRAP.at[index] ?? 1) * length,
      )
    })
  })
}

/**
 * A player let into a session (decision 377). Over the screen that goes: what
 * came over it, the box that waited for the game master's answer, shrinks
 * into its middle as it does when it is answered; then the den's light pours
 * down the screen and stays whole. Over the screen that comes: the light is
 * whole before the first paint, then breaks up. What it looks like at each
 * moment is `pour.ts`.
 */
async function pour(layer: HTMLElement, closing: boolean): Promise<void> {
  const sheet = layer.querySelector<HTMLCanvasElement>('.dn-dual__pour')
  if (!sheet) return
  if (!closing) return pourOver(sheet, 'opening')
  const box = layer.querySelector<HTMLElement>('.dn-popup__box')
  if (box) {
    await ended([animate(box, { scale: [1, 0] }, { duration: DURATION.quick, ease: EASE.in }).finished], DURATION.quick)
    // Gone, it stays gone until its screen is taken away.
    box.style.scale = '0'
  }
  await pourOver(sheet, 'closing')
}

/**
 * Marks a screen as moving for as long as `move` lasts: a test waits for it before it judges the screen. A fight taking the
 * screens is marked as such: a test counts how often a fight's entry plays (decision 527).
 */
async function moving(layer: HTMLElement, move: Promise<void>, what: 'fight' | '' = ''): Promise<void> {
  layer.dataset.moving = what
  try {
    await move
  } finally {
    delete layer.dataset.moving
  }
}

/** A screen comes in. Call it before the screen is first painted. */
export function arrive(layer: HTMLElement, passage: Passage, place: ScreenPlace): Promise<void> {
  if (passage.trap) return moving(layer, trap(layer, false, place), 'fight')
  if (passage.flood) return moving(layer, flood(layer, passage.flood, true, passage.direction))
  if (passage.pour) return moving(layer, pour(layer, false))
  if (passage.dex) return moving(layer, dexUncovers(layer, passage.dex, place))
  return moving(layer, passage.wipe ? sweep(layer, false) : fly(layer, passage.direction, true))
}

/** A screen goes out. It resolves when nothing of it shows any more. */
export function leave(layer: HTMLElement, passage: Passage, place: ScreenPlace): Promise<void> {
  if (passage.trap) return moving(layer, trap(layer, true, place), 'fight')
  if (passage.flood) return moving(layer, flood(layer, passage.flood, false, passage.direction))
  if (passage.pour) return moving(layer, pour(layer, true))
  if (passage.dex) return moving(layer, dexCovers(layer, passage.dex, place))
  return moving(layer, passage.wipe ? sweep(layer, true) : fly(layer, passage.direction === 1 ? -1 : 1, false))
}
