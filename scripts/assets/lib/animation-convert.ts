/**
 * An animation of Pokémon Essentials turned into the app's own form
 * (src/animations/animation.ts), when the artwork is pinned. Places and sizes
 * keep Essentials' units; what equals Essentials' default is left out; a
 * picture cell that is not visible is not kept, the two Pokémon's own cells
 * always are. A sheet or sound is named by the id `names` gives it, or the
 * timing that plays it is dropped when it gives none (a file left out with
 * nothing in its place). An opacity, a colour or a tone beyond its range is
 * brought within it, as RGSS does when it is given one.
 */
import type { AnimationCell, AnimationData, AnimationTiming } from '../../../src/animations/animation.ts'
import type { EssentialsAnimation, EssentialsCell, EssentialsTiming } from './essentials-animations.ts'

export interface FileNames {
  /** The id of the sheet or plane picture of that name, or `undefined` when there is none to draw. */
  sheet: (name: string, hue: number) => string | undefined
  /** The id of the sound of that name, or `undefined` when there is none to play. */
  sound: (name: string) => string | undefined
}

export function convertAnimation(source: EssentialsAnimation, names: FileNames): AnimationData {
  return {
    sheet: source.graphic === '' ? null : (names.sheet(source.graphic, source.hue) ?? null),
    frames: source.frames.map((frame) => frame.flatMap((cell, slot) => (cell === null || (slot > 1 && !cell.visible) ? [] : [cellOf(cell, slot)]))),
    timings: source.timings.flatMap((timing) => timingOf(timing, names)),
  }
}

/** RGSS keeps an opacity and a colour's channels within 0 and 255, a tone's red, green and blue within −255 and 255, its grey within 0 and 255. */
const within = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value))
const byte = (value: number): number => within(value, 0, 255)

function cellOf(source: EssentialsCell, slot: number): AnimationCell {
  const cell: AnimationCell = { slot, x: source.x, y: source.y, pattern: source.pattern, focus: source.focus, priority: source.priority }
  if (source.zoomX !== 100) cell.zoomX = source.zoomX
  if (source.zoomY !== 100) cell.zoomY = source.zoomY
  if (source.angle !== 0) cell.angle = source.angle
  if (source.mirror) cell.mirror = true
  if (source.blend !== 0) cell.blend = source.blend
  const opacity = byte(source.opacity)
  const color = source.color.map(byte) as [number, number, number, number]
  const [red, green, blue, grey] = source.tone
  const tone: [number, number, number, number] = [within(red, -255, 255), within(green, -255, 255), within(blue, -255, 255), byte(grey)]
  if (opacity !== 255) cell.opacity = opacity
  if (color[3] !== 0) cell.color = color
  if (tone.some((value) => value !== 0)) cell.tone = tone
  if (!source.visible) cell.hidden = true
  return cell
}

function timingOf(source: EssentialsTiming, names: FileNames): AnimationTiming[] {
  const { frame } = source
  const plane = source.type === 1 || source.type === 2 ? 'back' : 'front'
  switch (source.type) {
    case 0: {
      if (source.name === '') return [{ frame, kind: 'sound', sound: null, volume: source.volume, pitch: source.pitch }]
      const sound = names.sound(source.name)
      return sound === undefined ? [] : [{ frame, kind: 'sound', sound, volume: source.volume, pitch: source.pitch }]
    }
    case 1:
    case 3: {
      const [red, green, blue, alpha] = source.color
      const color: [number, number, number, number] = [byte(red ?? 0), byte(green ?? 0), byte(blue ?? 0), byte(alpha ?? 0)]
      // A picture that cannot be drawn leaves the plane as Essentials sets it with no name: one colour.
      const picture = source.name === '' ? null : (names.sheet(source.name, 0) ?? null)
      return [{ frame, kind: 'set', plane, picture, x: source.bgX ?? 0, y: source.bgY ?? 0, opacity: byte(source.opacity ?? 0), color }]
    }
    case 2:
    case 4:
      return [
        {
          frame,
          kind: 'change',
          plane,
          x: source.bgX,
          y: source.bgY,
          // A change's target is kept as it is: RGSS brings each step of it within range, not the target (src/animations/timeline.ts).
          opacity: source.opacity,
          color: source.color,
          over: source.duration,
        },
      ]
  }
}
