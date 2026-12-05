/**
 * Pokémon Showdown's battle scene, as its move animations use it, made into
 * something that can be sampled (decision 475: Showdown's drawing stands in
 * for the moves the fan project lacks). Its behaviour is read in its client's
 * `battle-animations.ts` (commit ce010f8d, MIT): an effect is shown at a
 * start and moved to an end, each Pokémon delayed and moved, every move
 * queued one after the other on what it moves, as jQuery does; a place is
 * projected by its depth (`pos`), eased as `posT` and its easings say. None
 * of its code runs here: the animations that call this are translated from
 * its CC0 table (showdown-stand-ins.ts). The sampled result is cells of the
 * app's own form, at Essentials' 20 frames a second, placed on the line from
 * the user to the target (focus 3) so that they land on Denborn's scene as
 * the fan project's do.
 */
import { ANIMATION_FPS, type AnimationCell, type AnimationData, FOCUS_TARGET, FOCUS_USER } from '../../../src/animations/animation.ts'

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
}

/** One recorded animation: what is shown, how it moves, and when its sounds play. */
export class ShowdownScene {
  private readonly elements: SceneElement[] = []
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

  /** `showEffect`: a new picture, then moved as `animateEffect` moves it. Gives what a chain moves on. */
  showEffect(variant: PictureVariant, start: ScenePos, end: ScenePos, transition: string, after?: string): SceneElement {
    const element: SceneElement = { kind: 'effect', variant, initial: {}, queue: [], queueEnd: 0 }
    this.elements.push(element)
    return this.animateEffect(element, start, end, transition, after)
  }

  /** `animateEffect`, step for step: shown where it starts (hidden until its time if it has one), moved to its end, then faded or burst. */
  animateEffect(element: SceneElement, start: ScenePos, end: ScenePos, transition: string, after?: string): SceneElement {
    const size = element.variant?.picture ?? SPRITE
    // Showdown reads a time of 0 as none: no delay, and an end half a second after the start.
    const begin = { ...start, time: start.time || 0 }
    const finish: ScenePos = { ...end, time: end.time || begin.time + 500 }
    if (!finish.scale && finish.scale !== 0 && begin.scale) finish.scale = begin.scale
    if (!finish.xscale && finish.xscale !== 0 && begin.xscale) finish.xscale = begin.xscale
    if (!finish.yscale && finish.yscale !== 0 && begin.yscale) finish.yscale = begin.yscale
    const whole = { ...begin, ...finish }
    const startpos = pos(begin, size, false)
    if (begin.time) {
      Object.assign(element.initial, { ...startpos, opacity: 0 })
      element.queueEnd += begin.time
      this.queue(element, linear({ opacity: startpos.opacity }), 1)
    } else if (element.queue.length > 0) this.queue(element, linear(startpos), 0)
    else Object.assign(element.initial, startpos)
    this.queue(element, posT(whole, size, false, transition, begin), whole.time - begin.time)
    if (after === 'fade') this.queue(element, linear({ opacity: 0 }), 100)
    if (after === 'explode') {
      const burst = { ...whole, opacity: 0 }
      if (burst.scale) burst.scale *= 3
      if (burst.xscale) burst.xscale *= 3
      if (burst.yscale) burst.yscale *= 3
      this.queue(element, linear(pos(burst, size, false)), 200)
    }
    return element
  }

  /** How long it lasts, in milliseconds: until the last of its queues is over. */
  length(): number {
    return Math.max(0, ...this.elements.map((element) => element.queueEnd))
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

  /** The animation, sampled at Essentials' frames: its sprites in slots 0 and 1, its pictures after, placed on the line from the user to the target. */
  sample(variants: readonly PictureVariant[], sheet: string, sounds: readonly { at: number; sound: string; volume: number; pitch: number }[]): AnimationData {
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
        const index = element.variant ? variants.indexOf(element.variant) : -1
        const at = slot++
        if (index < 0 || box.opacity <= 0 || box.width <= 0 || box.height <= 0 || !element.variant) continue
        cells.push({
          slot: at,
          ...centre,
          pattern: index,
          focus: 3,
          priority: 1,
          zoomX: (100 * box.width * TO_ESSENTIALS) / element.variant.picture.w,
          zoomY: (100 * box.height * TO_ESSENTIALS) / element.variant.picture.h,
          opacity: Math.round(Math.min(1, box.opacity) * 255),
        })
      }
      frames.push(cells.sort((a, b) => a.slot - b.slot))
    }
    return {
      sheet,
      frames,
      timings: sounds.map((each) => ({ frame: Math.floor((each.at * ANIMATION_FPS) / 1000), kind: 'sound' as const, sound: each.sound, volume: each.volume, pitch: each.pitch })),
    }
  }
}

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
