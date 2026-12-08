/**
 * Pokémon Showdown's battle scene, as its move animations use it, made into
 * something that can be sampled (decision 475: Showdown's drawing stands in
 * for the moves the fan project lacks). Its behaviour is read in its client's
 * `battle-animations.ts` (commit ce010f8d, MIT): an effect is shown at a
 * start and moved to an end, each Pokémon delayed and moved, every move
 * queued one after the other on what it moves, as jQuery does; a place is
 * projected by its depth (`pos`), eased as `posT` and its easings say; a
 * background is laid behind the Pokémon, faded in and out (`backgroundEffect`).
 * None of its code runs here: the animations that call this are translated
 * from its CC0 table (showdown-stand-ins.ts, showdown-max-moves.ts). The
 * sampled result is cells of the app's own form, at Essentials' 20 frames a
 * second, placed on the line from the user to the target (focus 3) so that
 * they land on Denborn's scene as the fan project's do; a background is the
 * back plane.
 */
import { ANIMATION_FPS, type AnimationCell, type AnimationData, type AnimationTiming, FOCUS_TARGET, FOCUS_USER, SHEET_CELL } from '../../../src/animations/animation.ts'
import { type Picture, blank, setPixel } from './png.ts'

/** A place of Showdown's scene: x across, y up, z from the near side (0) to the far one (200). */
export interface ScenePos {
  x?: number
  y?: number
  z?: number
  scale?: number
  xscale?: number
  yscale?: number
  opacity?: number
  time?: number
}

/** A picture Showdown draws, by its id in its `BattleEffects`, and its size. */
export interface EffectPicture {
  id: string
  w: number
  h: number
}

/** A picture with a CSS filter Showdown lays on it, drawn once into the sheet. */
export interface PictureVariant {
  picture: EffectPicture
  filter: string
}

/** A Pokémon's own picture shown as an effect (Showdown's `attacker.sp`): a copy of the user or of the target. */
export interface SpriteCopy {
  copy: 'user' | 'target'
}

/**
 * How much smaller a picture is drawn in a square of the sheet than Showdown draws it: Showdown stretches a picture to
 * the size its `BattleEffects` gives, which may be larger than a square (its lightning is 229 tall).
 */
export const cellFit = (picture: EffectPicture): number => Math.min(1, SHEET_CELL / Math.max(picture.w, picture.h))

/** A background as Showdown lays one (`backgroundEffect`): one colour, or CSS's gradient from the top, one colour down to `until` (0 to 1) then towards the other. */
export type Background = { colour: Rgb } | { from: Rgb; until: number; to: Rgb }
type Rgb = [number, number, number]

/** Showdown's background of an animation, read: a colour (`#rrggbb`), or `linear-gradient(#rrggbb p%, #rrggbb)` (its closing bracket may be missing, as CSS allows). */
export function readBackground(css: string): Background {
  const colour = (hex: string): Rgb => [0, 2, 4].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)) as Rgb
  const plain = /^#([0-9a-f]{6})$/i.exec(css.trim())
  if (plain?.[1]) return { colour: colour(plain[1]) }
  const gradient = /^linear-gradient\(\s*#([0-9a-f]{6})\s+(\d+)%\s*,\s*#([0-9a-f]{6})\s*\)?$/i.exec(css.trim())
  if (gradient?.[1] && gradient[2] && gradient[3]) return { from: colour(gradient[1]), until: Number(gradient[2]) / 100, to: colour(gradient[3]) }
  throw new Error(`a background this does not know: ${css}`)
}

/** A gradient as CSS draws it from the top of a picture `height` tall (a few pixels wide: the back plane repeats it across). */
export function gradientPicture(gradient: Extract<Background, { from: Rgb }>, height: number): Picture {
  const picture = blank(4, height)
  for (let y = 0; y < height; y++) {
    const t = (y + 0.5) / height
    const towards = t <= gradient.until ? 0 : (t - gradient.until) / (1 - gradient.until)
    const colour = gradient.from.map((from, at) => Math.round(from + ((gradient.to[at] ?? from) - from) * towards))
    for (let x = 0; x < picture.width; x++) setPixel(picture, x, y, [colour[0] ?? 0, colour[1] ?? 0, colour[2] ?? 0, 255])
  }
  return picture
}

/** How long a background takes to come and to go, as Showdown fades it (`backgroundEffect`), in milliseconds. */
const BACKGROUND_FADE = 250
interface BackgroundShown {
  background: Background
  delay: number
  duration: number
  opacity: number
}

type Easing = 'linear' | 'swing' | 'quadUp' | 'quadDown' | 'ballisticUp' | 'ballisticDown'
/** What jQuery moves: the picture's top left corner, its size, its opacity. */
interface Box {
  left: number
  top: number
  width: number
  height: number
  opacity: number
}
type Eased = { [K in keyof Box]?: [number, Easing] }
interface Step {
  start: number
  duration: number
  to: Eased
}
interface SceneElement {
  kind: 'effect' | 'user' | 'target'
  variant?: PictureVariant
  /** An effect that is a Pokémon's own picture. */
  copy?: SpriteCopy['copy']
  /** Set at once, when the animation is made. */
  initial: Partial<Box>
  queue: Step[]
  queueEnd: number
}

const EASINGS: Record<Easing, (p: number) => number> = {
  linear: (p) => p,
  // jQuery's own.
  swing: (p) => 0.5 - Math.cos(p * Math.PI) / 2,
  quadUp: (p) => 1 - (1 - p) * (1 - p),
  quadDown: (p) => p * p,
  ballisticUp: (p) => -3 * p * p + 4 * p,
  ballisticDown: (p) => 1 - (-3 * (1 - p) * (1 - p) + 4 * (1 - p)),
}

/** Showdown's projection of a place to its 640 by 360 battle (`pos`): a Pokémon's sprite of Generation 5 grows twice as fast with nearness as an effect. */
function pos(loc: ScenePos, size: { w: number; h: number }, sprite: boolean): Box {
  const full = { x: 0, y: 0, z: 0, scale: 1, opacity: 1, ...loc }
  const xscale = full.xscale ?? full.scale
  const yscale = full.yscale ?? full.scale
  let scale = sprite ? 2 - full.z / 200 : 1.5 - 0.5 * (full.z / 200)
  if (scale < 0.1) scale = 0.1
  let left = 210 + (410 - 190) * (full.z / 200) + Math.floor(full.x * scale)
  let top = 245 + (135 - 245) * (full.z / 200) - Math.floor(full.y * scale)
  const width = Math.floor(size.w * scale * xscale)
  const height = Math.floor(size.h * scale * yscale)
  left -= Math.floor(width / 2)
  top -= Math.floor(height / 2)
  return { left, top, width, height, opacity: full.opacity }
}

/** How each value is eased towards a place (`posT`). `from` is where the move started from, for a jump's way up or down. */
function posT(loc: ScenePos, size: { w: number; h: number }, sprite: boolean, transition: string | undefined, from: ScenePos): Eased {
  const to = pos(loc, size, sprite)
  const old = pos(from, size, sprite)
  const map: Record<keyof Box, Easing> = { left: 'linear', top: 'linear', width: 'linear', height: 'linear', opacity: 'linear' }
  if (transition === 'ballistic') map.top = to.top < old.top ? 'ballisticUp' : 'ballisticDown'
  if (transition === 'ballisticUnder') map.top = to.top < old.top ? 'ballisticDown' : 'ballisticUp'
  if (transition === 'ballistic2') map.top = to.top < old.top ? 'quadUp' : 'quadDown'
  if (transition === 'ballistic2Back') map.top = (loc.z ?? 0) > 0 ? 'quadUp' : 'quadDown'
  if (transition === 'ballistic2Under') map.top = to.top < old.top ? 'quadDown' : 'quadUp'
  const all = (easing: Easing): void => {
    map.left = easing
    map.top = easing
    map.width = easing
    map.height = easing
  }
  if (transition === 'swing') all('swing')
  if (transition === 'accel') all('quadDown')
  if (transition === 'decel') all('quadUp')
  return { left: [to.left, map.left], top: [to.top, map.top], width: [to.width, map.width], height: [to.height, map.height], opacity: [to.opacity, map.opacity] }
}

const linear = (box: Partial<Box>): Eased => Object.fromEntries(Object.entries(box).map(([key, value]) => [key, [value, 'linear']]))

/** A Pokémon's sprite as Showdown's animations move it: its place, and what moves it. A Generation 5 sprite is 96 pixels. */
export interface SceneSprite {
  x: number
  y: number
  z: number
  leftof: (offset: number) => number
  behind: (offset: number) => number
  delay: (time: number) => SceneSprite
  anim: (end: ScenePos, transition?: string) => SceneSprite
  /** Its picture, to be shown as an effect. */
  sp: SpriteCopy
}

/** One recorded animation: what is shown, how it moves, and when its sounds play. */
export class ShowdownScene {
  private readonly elements: SceneElement[] = []
  private readonly backgrounds: BackgroundShown[] = []
  readonly attacker: SceneSprite
  readonly defender: SceneSprite

  constructor() {
    this.attacker = this.sprite('user', 0, false)
    this.defender = this.sprite('target', 200, true)
  }

  private sprite(kind: 'user' | 'target', z: number, front: boolean): SceneSprite {
    const element: SceneElement = { kind, initial: pos({ z }, SPRITE, true), queue: [], queueEnd: 0 }
    this.elements.push(element)
    const sprite: SceneSprite = {
      x: 0,
      y: 0,
      z,
      sp: { copy: kind },
      leftof: (offset) => sprite.x + (front ? 1 : -1) * offset,
      behind: (offset) => sprite.z + (front ? 1 : -1) * offset,
      delay: (time) => {
        element.queueEnd += time
        return sprite
      },
      anim: (end, transition) => {
        const full: ScenePos = { x: sprite.x, y: sprite.y, z: sprite.z, scale: 1, opacity: 1, time: 500, ...end }
        // A move of no time is set at once, not queued, as jQuery's `css` is.
        if (full.time === 0) Object.assign(element.initial, pos(full, SPRITE, true))
        else this.queue(element, posT(full, SPRITE, true, transition, { x: sprite.x, y: sprite.y, z: sprite.z }), full.time ?? 500)
        return sprite
      },
    }
    return sprite
  }

  private queue(element: SceneElement, to: Eased, duration: number): void {
    element.queue.push({ start: element.queueEnd, duration, to })
    element.queueEnd += duration
  }

  /** `showEffect`: a new picture, or a copy of a Pokémon's, then moved as `animateEffect` moves it. Gives what a chain moves on. */
  showEffect(shown: PictureVariant | SpriteCopy, start: ScenePos, end: ScenePos, transition: string, after?: string): SceneElement {
    const element: SceneElement = { kind: 'effect', ...('copy' in shown ? { copy: shown.copy } : { variant: shown }), initial: {}, queue: [], queueEnd: 0 }
    this.elements.push(element)
    return this.animateEffect(element, start, end, transition, after)
  }

  /** `backgroundEffect`: laid behind the Pokémon after `delay`, faded in, held, faded out, all in `duration` and one fade more. */
  backgroundEffect(css: string, duration: number, opacity = 1, delay = 0): void {
    this.backgrounds.push({ background: readBackground(css), delay, duration, opacity })
  }

  /** `animateEffect`, step for step: shown where it starts (hidden until its time if it has one), moved to its end, then faded or burst. */
  animateEffect(element: SceneElement, start: ScenePos, end: ScenePos, transition: string, after?: string): SceneElement {
    const size = element.variant?.picture ?? SPRITE
    // A Pokémon's own picture grows with nearness as a sprite does.
    const sprite = element.copy !== undefined
    // Showdown reads a time of 0 as none: no delay, and an end half a second after the start.
    const begin = { ...start, time: start.time || 0 }
    const finish: ScenePos = { ...end, time: end.time || begin.time + 500 }
    if (!finish.scale && finish.scale !== 0 && begin.scale) finish.scale = begin.scale
    if (!finish.xscale && finish.xscale !== 0 && begin.xscale) finish.xscale = begin.xscale
    if (!finish.yscale && finish.yscale !== 0 && begin.yscale) finish.yscale = begin.yscale
    const whole = { ...begin, ...finish }
    const startpos = pos(begin, size, sprite)
    if (begin.time) {
      Object.assign(element.initial, { ...startpos, opacity: 0 })
      element.queueEnd += begin.time
      this.queue(element, linear({ opacity: startpos.opacity }), 1)
    } else if (element.queue.length > 0) this.queue(element, linear(startpos), 0)
    else Object.assign(element.initial, startpos)
    this.queue(element, posT(whole, size, sprite, transition, begin), whole.time - begin.time)
    if (after === 'fade') this.queue(element, linear({ opacity: 0 }), 100)
    if (after === 'explode') {
      const burst = { ...whole, opacity: 0 }
      if (burst.scale) burst.scale *= 3
      if (burst.xscale) burst.xscale *= 3
      if (burst.yscale) burst.yscale *= 3
      this.queue(element, linear(pos(burst, size, sprite)), 200)
    }
    return element
  }

  /** How long it lasts, in milliseconds: until the last of its queues, and of its backgrounds, is over. */
  length(): number {
    return Math.max(0, ...this.elements.map((element) => element.queueEnd), ...this.backgrounds.map((shown) => shown.delay + shown.duration + BACKGROUND_FADE))
  }

  /** Each picture and sprite as it stands at a moment. */
  at(time: number): { element: SceneElement; box: Box }[] {
    return this.elements.map((element) => {
      let box: Box = { left: 0, top: 0, width: 0, height: 0, opacity: 1, ...element.initial }
      for (const step of element.queue) {
        if (time < step.start) break
        const progress = step.duration > 0 ? Math.min(1, (time - step.start) / step.duration) : 1
        const next = { ...box }
        for (const [key, [value, easing]] of Object.entries(step.to) as [keyof Box, [number, Easing]][]) next[key] = box[key] + (value - box[key]) * EASINGS[easing](progress)
        box = next
        if (progress < 1) break
      }
      return { element, box }
    })
  }

  /**
   * The animation, sampled at Essentials' frames: its sprites in slots 0 and 1, its pictures after, placed on the line
   * from the user to the target; its backgrounds on the back plane, a gradient as the picture `gradientOf` names.
   */
  sample(
    variants: readonly PictureVariant[],
    sheet: string,
    sounds: readonly { at: number; sound: string; volume: number; pitch: number }[],
    gradientOf: (gradient: Extract<Background, { from: Rgb }>) => string = () => {
      throw new Error('a gradient with no picture to draw it')
    },
  ): AnimationData {
    const frames: AnimationCell[][] = []
    const count = Math.ceil((this.length() * ANIMATION_FPS) / 1000) + 1
    const rest = { user: pos({ z: 0 }, SPRITE, true), target: pos({ z: 200 }, SPRITE, true) }
    for (let frame = 0; frame < count; frame++) {
      const cells: AnimationCell[] = []
      let slot = 2
      for (const { element, box } of this.at((frame * 1000) / ANIMATION_FPS)) {
        const centre = toEssentials(box.left + box.width / 2, box.top + box.height / 2)
        if (element.kind !== 'effect') {
          const restBox = rest[element.kind]
          cells.push({
            slot: element.kind === 'user' ? 0 : 1,
            ...centre,
            pattern: element.kind === 'user' ? -1 : -2,
            focus: 3,
            priority: 1,
            ...(box.width !== restBox.width ? { zoomX: (100 * box.width) / restBox.width } : {}),
            ...(box.height !== restBox.height ? { zoomY: (100 * box.height) / restBox.height } : {}),
            ...(box.opacity < 1 ? { opacity: Math.round(box.opacity * 255) } : {}),
          })
          continue
        }
        const at = slot++
        if (box.opacity <= 0 || box.width <= 0 || box.height <= 0) continue
        if (element.copy) {
          // A copy of a Pokémon, as large as it stands at rest when it is at its place.
          const restBox = rest[element.copy]
          cells.push({ slot: at, ...centre, pattern: element.copy === 'user' ? -1 : -2, focus: 3, priority: 1, zoomX: (100 * box.width) / restBox.width, zoomY: (100 * box.height) / restBox.height, opacity: Math.round(Math.min(1, box.opacity) * 255) })
          continue
        }
        const index = element.variant ? variants.indexOf(element.variant) : -1
        if (index < 0 || !element.variant) continue
        const fit = cellFit(element.variant.picture)
        cells.push({
          slot: at,
          ...centre,
          pattern: index,
          focus: 3,
          priority: 1,
          zoomX: (100 * box.width * TO_ESSENTIALS) / (element.variant.picture.w * fit),
          zoomY: (100 * box.height * TO_ESSENTIALS) / (element.variant.picture.h * fit),
          opacity: Math.round(Math.min(1, box.opacity) * 255),
        })
      }
      frames.push(cells.sort((a, b) => a.slot - b.slot))
    }
    return {
      sheet,
      frames,
      timings: [...this.backPlane(gradientOf), ...sounds.map((each) => ({ frame: frameOf(each.at), kind: 'sound' as const, sound: each.sound, volume: each.volume, pitch: each.pitch }))],
    }
  }

  /**
   * The backgrounds on the back plane, one at a time: each faded in, held and faded out as Showdown does; one that comes
   * while another shows takes the plane at the opacity the other had, and the other's fading out is left to it.
   */
  private backPlane(gradientOf: (gradient: Extract<Background, { from: Rgb }>) => string): AnimationTiming[] {
    const shown = [...this.backgrounds].sort((a, b) => a.delay - b.delay)
    const fade = frameOf(BACKGROUND_FADE)
    return shown.flatMap((each, at): AnimationTiming[] => {
      const before = shown[at - 1]
      const next = shown[at + 1]
      const showing = before !== undefined && before.delay + before.duration + BACKGROUND_FADE > each.delay
      const look = 'colour' in each.background ? { picture: null, color: [...each.background.colour, 255] as [number, number, number, number] } : { picture: gradientOf(each.background), color: [0, 0, 0, 0] as [number, number, number, number] }
      const start = frameOf(each.delay)
      const opacity = Math.round(each.opacity * 255)
      const timings: AnimationTiming[] = [
        { frame: start, kind: 'set', plane: 'back', picture: look.picture, x: 0, y: 0, opacity: showing ? Math.round(before.opacity * 255) : 0, color: look.color },
        { frame: start, kind: 'change', plane: 'back', x: null, y: null, opacity, color: [null, null, null, null], over: fade },
      ]
      const takenOver = next !== undefined && next.delay < each.delay + each.duration + BACKGROUND_FADE
      if (!takenOver) timings.push({ frame: frameOf(each.delay + each.duration), kind: 'change', plane: 'back', x: null, y: null, opacity: 0, color: [null, null, null, null], over: fade })
      return timings
    })
  }
}

const frameOf = (milliseconds: number): number => Math.floor((milliseconds * ANIMATION_FPS) / 1000)

/** A Generation 5 sprite's box, for Showdown's projection of a Pokémon. */
const SPRITE = { w: 96, h: 96 }
/** Showdown's two Pokémon stand at (210, 245) and (430, 135) of its battle, Essentials' at (128, 224) and (384, 96): one scale on both axes. */
const TO_ESSENTIALS = (FOCUS_TARGET.x - FOCUS_USER.x) / (430 - 210)

function toEssentials(x: number, y: number): { x: number; y: number } {
  return { x: FOCUS_USER.x + (x - 210) * TO_ESSENTIALS, y: FOCUS_USER.y + (y - 245) * ((FOCUS_TARGET.y - FOCUS_USER.y) / (135 - 245)) }
}

// --- CSS filters, laid once on a picture -------------------------------------------

/** The matrices of CSS's filter functions (Filter Effects Module, level 1), applied one after the other on sRGB, each step within 0 and 1. */
export function filteredPixels(pixels: Uint8Array, filter: string): Uint8Array {
  const out = new Uint8Array(pixels)
  const steps = [...filter.matchAll(/([a-z-]+)\(([^)]*)\)/g)].map(([, name = '', argument = '']) => {
    const [, value = '', unit = ''] = /^\s*([-\d.]+)(deg|%)?\s*$/.exec(argument) ?? []
    if (!['brightness', 'saturate', 'hue-rotate'].includes(name) || value === '') throw new Error(`a CSS filter this does not know: ${name}(${argument})`)
    return { name, amount: unit === '%' ? Number(value) / 100 : Number(value) }
  })
  for (let at = 0; at < out.length; at += 4) {
    let rgb = [(out[at] ?? 0) / 255, (out[at + 1] ?? 0) / 255, (out[at + 2] ?? 0) / 255]
    for (const { name, amount } of steps) {
      const m = name === 'brightness' ? [amount, 0, 0, 0, amount, 0, 0, 0, amount] : name === 'saturate' ? saturate(amount) : hueRotate(amount)
      rgb = [0, 1, 2].map((row) => Math.min(1, Math.max(0, (m[row * 3] ?? 0) * (rgb[0] ?? 0) + (m[row * 3 + 1] ?? 0) * (rgb[1] ?? 0) + (m[row * 3 + 2] ?? 0) * (rgb[2] ?? 0))))
    }
    out[at] = Math.round((rgb[0] ?? 0) * 255)
    out[at + 1] = Math.round((rgb[1] ?? 0) * 255)
    out[at + 2] = Math.round((rgb[2] ?? 0) * 255)
  }
  return out
}

function saturate(s: number): number[] {
  return [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s, 0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s, 0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s]
}

function hueRotate(degrees: number): number[] {
  const angle = (degrees * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return [
    0.213 + cos * 0.787 - sin * 0.213, 0.715 - cos * 0.715 - sin * 0.715, 0.072 - cos * 0.072 + sin * 0.928,
    0.213 - cos * 0.213 + sin * 0.143, 0.715 + cos * 0.285 + sin * 0.14, 0.072 - cos * 0.072 - sin * 0.283,
    0.213 - cos * 0.213 - sin * 0.787, 0.715 - cos * 0.715 + sin * 0.715, 0.072 + cos * 0.928 + sin * 0.072,
  ]
}
