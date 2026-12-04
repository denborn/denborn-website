/**
 * The fan pack "Animated Pokemon System" (decision 388), turned into battle
 * sprites the app shows as it shows Showdown's: one GIF a strip, named as
 * Showdown names its own. Pure: the pack's pictures and texts are handed in.
 *
 * A strip is a row of square frames, each as tall as the strip. Its frames
 * are cropped to the box all of them share, as Showdown's sprites are: the
 * app stands a sprite on its picture's bottom edge. A frame lasts what the
 * pack's plugin shows it for: `round(speed / 2 × 90)` milliseconds by its
 * rule (`[008] Deluxe Bitmap.rb`), turned at the first of its 60 draws a
 * second past that delay; the speed is the Pokémon's `AnimationSpeed` in the
 * plugin's metrics, the back's first, 2 when it has none, 0 for a picture
 * that does not move.
 */
import { type GifFrame, gifBytes } from './gif.ts'
import { type Picture, cut } from './png.ts'

/** How fast a Pokémon's strips play, seen from behind and from the front. */
export interface Speeds {
  back: number
  front: number
}

/** The plugin's own: `ANIMATION_FRAME_DELAY` of `[000] Settings.rb`, and the speed of a Pokémon the metrics say nothing of. */
const FRAME_DELAY_MS = 90
const DEFAULT_SPEED = 2
/** The plugin turns a frame at the first of its draws past the delay: 60 a second. */
const DRAWS_A_SECOND = 60

/** Each Pokémon's speeds by the key its metrics give it ("KINGAMBIT", "XERNEAS,1", "PIKACHU,,female"), from every metrics file. */
export function animationSpeeds(files: readonly { name: string; text: string }[]): { speeds: Map<string, Speeds>; problems: string[] } {
  const speeds = new Map<string, Speeds>()
  const problems: string[] = []
  for (const { name, text } of files) {
    let key: string | undefined
    for (const line of text.split(/\r?\n/)) {
      const section = /^\[(.+)\]\s*$/.exec(line)
      if (section) key = section[1]
      const speed = /^AnimationSpeed\s*=\s*(\d+)(?:\s*,\s*(\d+))?\s*$/.exec(line)
      if (!speed || key === undefined) continue
      const back = Number(speed[1])
      const read: Speeds = { back, front: speed[2] === undefined ? back : Number(speed[2]) }
      const known = speeds.get(key)
      if (known && (known.back !== read.back || known.front !== read.front)) problems.push(`${key} plays at two speeds, in ${name} and in another metrics file`)
      speeds.set(key, read)
    }
  }
  return { speeds, problems }
}

/** A picture's speeds: its own key's, else its Pokémon's ordinary form's, else the plugin's default. */
export function speedsOf(speeds: ReadonlyMap<string, Speeds>, name: string, form: number, female: boolean): Speeds {
  const keys = [...(female ? [`${name},${form > 0 ? form : ''},female`] : []), ...(form > 0 ? [`${name},${form}`] : []), name]
  for (const key of keys) {
    const found = speeds.get(key)
    if (found) return found
  }
  return { back: DEFAULT_SPEED, front: DEFAULT_SPEED }
}

/** How long a frame shows at a speed, in GIF's hundredths of a second; nothing for a picture that does not move. */
export function delayOf(speed: number): number | undefined {
  if (speed <= 0) return undefined
  const ms = Math.round((speed / 2) * FRAME_DELAY_MS)
  const draws = Math.ceil((ms * DRAWS_A_SECOND) / 1000)
  return Math.round((draws * 100) / DRAWS_A_SECOND)
}

/** The square frames of a strip, left to right. */
export function framesOf(strip: Picture, source: string): Picture[] {
  const { width, height } = strip
  if (height === 0 || width % height !== 0) throw new Error(`${source}: a strip ${width} by ${height} is no row of square frames`)
  return Array.from({ length: width / height }, (_, index) => cut(strip, { x: index * height, y: 0, width: height, height }))
}

/** The frames cut to the box every drawn pixel of every one of them fits in. */
export function cropped(frames: readonly Picture[], source: string): Picture[] {
  let left = Infinity
  let top = Infinity
  let right = -1
  let bottom = -1
  for (const frame of frames) {
    for (let y = 0; y < frame.height; y++) {
      for (let x = 0; x < frame.width; x++) {
        if ((frame.pixels[(y * frame.width + x) * 4 + 3] ?? 0) === 0) continue
        left = Math.min(left, x)
        right = Math.max(right, x)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
    }
  }
  if (right < 0) throw new Error(`${source}: nothing is drawn in it`)
  const box = { x: left, y: top, width: right - left + 1, height: bottom - top + 1 }
  return frames.map((frame) => cut(frame, box))
}

/**
 * A picture whose half transparent pixels, which a GIF cannot show, are made
 * clear under half and solid from half, and how many there were. The pack's
 * few such pixels are within a few steps of clear or solid (2026-12-04:
 * Alcremie's Sweet looks from behind, Spiky-eared Pichu): rounding them is not
 * seen, and the count says so where it is not.
 */
export function roundedAlpha(picture: Picture): { picture: Picture; rounded: number } {
  const pixels = picture.pixels.slice()
  let rounded = 0
  for (let at = 3; at < pixels.length; at += 4) {
    const alpha = pixels[at] ?? 0
    if (alpha === 0 || alpha === 255) continue
    pixels[at] = alpha < 128 ? 0 : 255
    rounded++
  }
  return { picture: { ...picture, pixels }, rounded }
}

/** A strip as a battle sprite's GIF: its frames cropped, each for the delay of its speed; a still picture's first frame alone. */
export function stripGif(strip: Picture, speed: number, source: string): Uint8Array {
  const delay = delayOf(speed)
  const frames = cropped(framesOf(strip, source), source)
  const shown = delay === undefined ? frames.slice(0, 1) : frames
  const [first] = shown
  if (!first) throw new Error(`${source}: no frame`)
  return gifBytes(
    first.width,
    first.height,
    shown.map((frame): GifFrame => ({ pixels: frame.pixels, delay: delay ?? 0 })),
  )
}

/** The name Pokémon Essentials gives a form of its own data, from its `pokemon.txt` (form 0) or `pokemon_forms.txt`. */
export function essentialsFormName(pokemon: string, forms: string, name: string, form: number): string | undefined {
  const section = (text: string, key: string): string | undefined => text.split(/^\[/m).find((block) => block.startsWith(`${key}]`))
  const block = form === 0 ? section(pokemon, name) : section(forms, `${name},${form}`)
  return block ? /^FormName\s*=\s*(.+?)\s*$/m.exec(block)?.[1] : undefined
}

/**
 * Whether Showdown's name of the form the engine plays and Essentials' name of
 * a form are of the same form: every word of Showdown's ("Single-Strike") is in
 * Essentials' ("Single Strike Style"), "M" standing for "Male". A Pokémon of
 * one form only has no name of it in either.
 */
export function sameForm(showdown: string, essentials: string | undefined): boolean {
  const words = (text: string): string[] => text.toLowerCase().split(/[^a-z0-9%]+/).filter((word) => word !== '')
  const theirs = new Set(words(essentials ?? ''))
  const ours = showdown === 'M' ? ['male'] : showdown === 'F' ? ['female'] : words(showdown)
  return ours.every((word) => theirs.has(word))
}
