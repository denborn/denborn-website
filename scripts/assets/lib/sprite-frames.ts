/**
 * What a battle sprite needs to be stood and sized as the games and the fan
 * games do it (decision 482), read from its pictures and from the fan pack's
 * numbers, never while the app runs. Pure: pictures and texts are handed in.
 *
 * The fan pack "Animated Pokemon System" draws each Pokémon from a strip of
 * square frames, held by the middle of the square's bottom edge on its battle
 * position, then moved by the Pokémon's own offsets, set by hand
 * (`PBS/pokemon_metrics*.txt`, read by its plugin's `[004] Game Data.rb`).
 * Denborn's pictures are cut to the box their drawing moves in: where that
 * box sits in its square is what the offsets need.
 */
import type { GifAnimation } from './gif-read.ts'
import { framesOf, sameForm } from './pack.ts'
import type { Picture, Rect } from './png.ts'

/** The box of the pixels not wholly clear in RGBA `pixels` of `width` by `height`; nothing when none is drawn. */
export function opaqueBox(pixels: Uint8Array, width: number, height: number): Rect | undefined {
  let [left, top, right, bottom] = [width, height, -1, -1]
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((pixels[(y * width + x) * 4 + 3] ?? 0) === 0) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  }
  return right < 0 ? undefined : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 }
}

/** The smallest box holding all of them; nothing for none. */
export function unionOf(boxes: readonly (Rect | undefined)[]): Rect | undefined {
  const known = boxes.filter((box): box is Rect => box !== undefined)
  if (known.length === 0) return undefined
  const left = Math.min(...known.map((box) => box.x))
  const top = Math.min(...known.map((box) => box.y))
  const right = Math.max(...known.map((box) => box.x + box.width))
  const bottom = Math.max(...known.map((box) => box.y + box.height))
  return { x: left, y: top, width: right - left, height: bottom - top }
}

/** Where anything is ever drawn in an animated GIF, on its screen: every frame's drawn pixels at their place. */
export function drawnBox(animation: GifAnimation): Rect | undefined {
  return unionOf(
    animation.frames.map((frame) => {
      const box = opaqueBox(frame.pixels, frame.rect.width, frame.rect.height)
      return box && { ...box, x: box.x + frame.rect.x, y: box.y + frame.rect.y }
    }),
  )
}

/** A strip of the pack: how many square frames, how large a square, and the box its drawing moves in, in a square's own pixels. */
export interface PackFrame {
  frames: number
  side: number
  box: Rect
}

/** The square frame of a strip of the pack, and the box drawn in it over all its frames. */
export function packFrameOf(strip: Picture, source: string): PackFrame {
  const frames = framesOf(strip, source)
  const box = unionOf(frames.map((frame) => opaqueBox(frame.pixels, frame.width, frame.height)))
  if (!box) throw new Error(`${source}: nothing is drawn in it`)
  return { frames: frames.length, side: strip.height, box }
}

/**
 * How a box sits in its square, against one lead taken on four Pokémon on 2026-12-05: "the box in the middle of a square
 * as large as its longer side". Each test is its own: whether the square is that size, and whether the space on either
 * side of the box differs by no more than a pixel, across and down.
 */
export function squareLead(frame: PackFrame): { longerSide: boolean; centredAcross: boolean; centredDown: boolean } {
  const { side, box } = frame
  const left = box.x
  const right = side - box.x - box.width
  const top = box.y
  const bottom = side - box.y - box.height
  return { longerSide: side === Math.max(box.width, box.height), centredAcross: Math.abs(left - right) <= 1, centredDown: Math.abs(top - bottom) <= 1 }
}

/**
 * How alike two pictures of one size are: the share of the pixels drawn in either that are drawn in both with one
 * colour. 1 for the same picture; nothing for pictures of different sizes, which cannot be laid one on the other.
 */
export function sameShare(a: Picture, b: Picture): number | undefined {
  if (a.width !== b.width || a.height !== b.height) return undefined
  let drawn = 0
  let same = 0
  for (let at = 0; at < a.pixels.length; at += 4) {
    const inA = (a.pixels[at + 3] ?? 0) > 0
    const inB = (b.pixels[at + 3] ?? 0) > 0
    if (!inA && !inB) continue
    drawn++
    if (inA && inB && a.pixels[at] === b.pixels[at] && a.pixels[at + 1] === b.pixels[at + 1] && a.pixels[at + 2] === b.pixels[at + 2]) same++
  }
  return drawn === 0 ? 1 : same / drawn
}

/** A Pokémon's numbers in the pack's metrics, in DS pixels (the plugin moves a sprite by twice them on a screen twice the DS). */
export interface PackMetrics {
  /** Across and down from its battle position seen from behind; the scale it is drawn at there, if not every back sprite's. */
  back: { x: number; y: number; scale?: number }
  front: { x: number; y: number; scale?: number }
  /** The shadow's: across, and down when seen from behind and from the front, from where the sprite is put. */
  shadow: { x: number; backY: number; frontY: number }
  shadowSize: number
  /** The file of the pack it was read in. */
  file: string
}

/** The plugin's own values for what a section leaves out (`[004] Game Data.rb`, `initialize`). */
const DEFAULT_SHADOW_SIZE = 1

const numbers = (value: string): number[] => value.split(',').map((part) => Number(part.trim()))

/**
 * Every section of the pack's metrics files by its own name as written ("CHARIZARD", "CHARIZARD,1", "PIKACHU,,female"),
 * and each section found in more than one file (the later file's kept, as the plugin's compiler keeps the last).
 */
export function readMetrics(files: readonly { name: string; text: string }[]): { sections: Map<string, PackMetrics>; twice: string[]; problems: string[] } {
  const sections = new Map<string, PackMetrics>()
  const twice: string[] = []
  const problems: string[] = []
  for (const { name, text } of files) {
    let key: string | undefined
    let values: Record<string, string> = {}
    const close = (): void => {
      if (key === undefined) return
      const back = numbers(values.BackSprite ?? '0,0')
      const front = numbers(values.FrontSprite ?? '0,0')
      const shadow = numbers(values.ShadowSprite ?? '0,0,0')
      if ([...back, ...front, ...shadow].some((value) => !Number.isInteger(value))) problems.push(`${name} [${key}]: a value that is not a whole number`)
      const scaled = (read: number[]): { x: number; y: number; scale?: number } => ({ x: read[0] ?? 0, y: read[1] ?? 0, ...(read[2] === undefined ? {} : { scale: read[2] }) })
      if (sections.has(key)) twice.push(`${key} (${sections.get(key)?.file ?? ''} and ${name})`)
      sections.set(key, {
        back: scaled(back),
        front: scaled(front),
        shadow: { x: shadow[0] ?? 0, backY: shadow[1] ?? 0, frontY: shadow[2] ?? 0 },
        shadowSize: values.ShadowSize === undefined ? DEFAULT_SHADOW_SIZE : Number(values.ShadowSize),
        file: name,
      })
    }
    for (const line of text.split(/\r?\n/)) {
      const section = /^\[(.+)\]\s*$/.exec(line)
      if (section) {
        close()
        key = section[1]
        values = {}
        continue
      }
      const pair = /^\s*(\w+)\s*=\s*(.+?)\s*$/.exec(line)
      if (pair?.[1] && pair[2] !== undefined) values[pair[1]] = pair[2]
    }
    close()
  }
  return { sections, twice, problems }
}

/**
 * The numbers the plugin draws a picture with, and the section they come from, as its `get_species_form` finds them: the
 * picture's own section (`CHARIZARD,1`; a female's `PIKACHU,,female` or `NAME,1,female`), else its species' (not the
 * male form's). A Pokémon with no section at all is drawn with the plugin's zeros: nothing is returned.
 */
export function metricsFor(sections: ReadonlyMap<string, PackMetrics>, name: string, form: number, female: boolean): { metrics: PackMetrics | undefined; from: string | undefined } {
  const own = form > 0 ? `${name},${form}${female ? ',female' : ''}` : female ? `${name},,female` : name
  const tried = own === name ? [name] : [own, name]
  for (const key of tried) {
    const metrics = sections.get(key)
    if (metrics) return { metrics, from: key }
  }
  return { metrics: undefined, from: undefined }
}

/**
 * Where a strip of the pack lies on another picture of the same drawing (Showdown's), found by its drawn pixels: the
 * frame of the strip whose drawn pixels are exactly those of `first` (the other picture's first frame, as shown), laid
 * on them; then where the middle of the bottom of the pack's square frame is in the other picture. Nothing when no
 * frame lies exactly: the two are not one drawing, or not in that frame. Two drawings of one shape in other colours
 * (a recolour) lie alike: which picture it is must be known otherwise (by its name).
 */
export function layStrip(first: Picture, strip: Picture, source: string): { hold: { x: number; y: number }; frame: number } | undefined {
  const target = opaqueBox(first.pixels, first.width, first.height)
  if (!target) return undefined
  const frames = framesOf(strip, source)
  for (const [index, frame] of frames.entries()) {
    const box = opaqueBox(frame.pixels, frame.width, frame.height)
    if (!box || box.width !== target.width || box.height !== target.height) continue
    let same = true
    for (let y = 0; y < box.height && same; y++) {
      for (let x = 0; x < box.width; x++) {
        const drawn = (frame.pixels[((box.y + y) * frame.width + box.x + x) * 4 + 3] ?? 0) > 0
        const there = (first.pixels[((target.y + y) * first.width + target.x + x) * 4 + 3] ?? 0) > 0
        if (drawn !== there) {
          same = false
          break
        }
      }
    }
    if (!same) continue
    // The square's corner in the other picture, then the middle of its bottom edge.
    const corner = { x: target.x - box.x, y: target.y - box.y }
    return { hold: { x: corner.x + strip.height / 2, y: corner.y + strip.height }, frame: index }
  }
  return undefined
}

/** One of Essentials' forms of a Pokémon: its number and its name (`FormName`), the form 0's from `pokemon.txt`. */
export interface EssentialsForm {
  form: number
  name: string | undefined
}

/** Essentials' forms of each Pokémon by its id, from its `pokemon.txt` (form 0) and `pokemon_forms.txt`. */
export function formNames(pokemon: string, forms: string): Map<string, EssentialsForm[]> {
  const byId = new Map<string, EssentialsForm[]>()
  const add = (id: string, form: EssentialsForm): void => {
    byId.set(id, [...(byId.get(id) ?? []), form])
  }
  for (const match of pokemon.matchAll(/^\[([A-Za-z0-9_]+)\]\s*$([\s\S]*?)(?=^\[|(?![\s\S]))/gm)) add(match[1] ?? '', { form: 0, name: /^FormName\s*=\s*(.+?)\s*$/m.exec(match[2] ?? '')?.[1] })
  for (const match of forms.matchAll(/^\[([A-Za-z0-9_]+),(\d+)\]\s*$([\s\S]*?)(?=^\[|(?![\s\S]))/gm)) add(match[1] ?? '', { form: Number(match[2]), name: /^FormName\s*=\s*(.+?)\s*$/m.exec(match[3] ?? '')?.[1] })
  return byId
}

/** Essentials' forms in the two tags the pack is read in: v21.1, which it follows, and v22, for what came after. */
export interface EssentialsNames {
  v21: ReadonlyMap<string, EssentialsForm[]>
  v22: ReadonlyMap<string, EssentialsForm[]>
}

/** Whether a form's name is a Mega Evolution's, a Primal Reversion's or a Gigantamax form's, as Showdown ("Mega-X", "Gmax") and Essentials ("Mega Charizard X") write it. */
const transformed = (name: string): boolean => /\b(Mega|Primal|Gigantamax|Gmax)\b/.test(name)

/** Showdown names a regional form by its region, Essentials by the region's adjective ("Alola", "Alolan Form"). */
const REGIONS: Readonly<Record<string, string>> = { Alola: 'Alolan', Galar: 'Galarian', Hisui: 'Hisuian', Paldea: 'Paldean' }

/** A picture of the pack, and the Essentials id, form and sex its numbers are read by. */
export interface PackPicture {
  picture: string
  name: string
  form: number
  female: boolean
  /** Where Essentials names that form, when it was found by its name: the tag and the form's name there. */
  essentials?: { tag: 'v21.1' | 'v22'; formName: string }
}

/**
 * Which picture of the pack a sprite is, by name: a row of `pack-forms.json` (the forms checked by hand against
 * Essentials); else Essentials' own form of that name (`sameForm`), in v21.1 then v22; with, for a form that has no
 * picture of its own, its species' picture, as Essentials itself draws it (`GameData::Species.check_graphic_file`,
 * `009_Species_files.rb`). A form Essentials does not name gives every picture of its species, to be told apart
 * otherwise (by laying them on the sprite).
 */
export function namePackPicture(asked: {
  stem: string
  sprite: { female: boolean; forme: string }
  row: { name: string; form: number; picture: string } | undefined
  id: string
  essentials: EssentialsNames
  has: (picture: string) => boolean
}): { pictures: PackPicture[]; how: string } {
  const { sprite, row, id, essentials, has } = asked
  if (row) return { pictures: [{ picture: row.picture, name: row.name, form: row.form, female: false }], how: 'its row of pack-forms.json' }
  const pictureOf = (form: number, female: boolean): string => {
    const own = `${id}${form > 0 ? `_${form}` : ''}${female ? '_female' : ''}`
    if (has(own)) return own
    const withoutSex = `${id}${form > 0 ? `_${form}` : ''}`
    return has(withoutSex) ? withoutSex : id
  }
  // A female's picture is not of the species' male form, which Showdown names "M" (Indeedee's, Basculegion's).
  const shown = sprite.female && sprite.forme === 'M' ? '' : sprite.forme
  // A female with no picture of her own is, in Essentials, a form named "Female" where it has one (Indeedee's, Meowstic's).
  const forme = shown === '' && sprite.female && !has(`${id}_female`) && [...(essentials.v21.get(id) ?? []), ...(essentials.v22.get(id) ?? [])].some((form) => sameForm('F', form.name)) ? 'F' : shown
  if (forme === '') return { pictures: [{ picture: pictureOf(0, sprite.female), name: id, form: 0, female: sprite.female }], how: 'its species' }
  for (const tag of ['v21', 'v22'] as const) {
    // A Mega, Primal or Gigantamax form is named so by both sides: an ordinary form is never one of them ("Curly" is not "Mega Tatsugiri (Curly Form)").
    const found = (essentials[tag].get(id) ?? []).filter((form) => transformed(form.name ?? '') === transformed(forme) && (sameForm(forme, form.name) || sameForm(REGIONS[forme] ?? forme, form.name)))
    const [only] = found
    const female = sprite.female && forme !== 'F'
    const essentialsTag = tag === 'v21' ? 'v21.1' : 'v22'
    if (found.length === 1 && only)
      return {
        pictures: [{ picture: pictureOf(only.form, female), name: id, form: only.form, female, ...(only.name === undefined ? {} : { essentials: { tag: essentialsTag, formName: only.name } }) }],
        how: `Essentials ${essentialsTag}'s form ${only.form}, "${only.name ?? ''}"`,
      }
  }
  const all = [...new Set([...(essentials.v21.get(id) ?? []), ...(essentials.v22.get(id) ?? [])].map((form) => form.form))]
    .map((form): PackPicture => ({ picture: form > 0 ? `${id}_${form}` : id, name: id, form, female: false }))
    .filter((one) => has(one.picture))
  const numbered = [id, ...Array.from({ length: 40 }, (_, at) => `${id}_${at + 1}`)].filter((picture) => has(picture) && !all.some((one) => one.picture === picture))
  return { pictures: [...all, ...numbered.map((picture): PackPicture => ({ picture, name: id, form: picture === id ? 0 : Number(picture.slice(id.length + 1)), female: false }))], how: 'no form of that name: every picture of its species' }
}

/**
 * The games' number of a form: the place of its name in its species' `formeOrder` (proven by the games' sprites lying on
 * Showdown's). None for a form outside that order (Gigantamax): the games have no picture of it, and their species'
 * picture laid on it gave a point anywhere (Gigantamax Meowth's in the middle of its body).
 */
export function gamesForm(order: readonly string[], name: string): number | undefined {
  const index = order.indexOf(name)
  return index < 0 ? undefined : index
}

/** What a picture's point is worked out from: the games' origin of it, or the pack's hold point and offset for it. */
export interface PointSource {
  side: 'front' | 'back'
  games?: { x: number; y: number } | undefined
  pack?: { hold: { x: number; y: number }; offset: { x: number; y: number; scale?: number } } | undefined
}

/** The pack's sprite scale on its screen of 512 by 384 when its metrics give none (`[000] Settings.rb`), halved for the DS. */
const PACK_SCALE = { front: 2 / 2, back: 3 / 2 } as const

const packScale = (side: 'front' | 'back', offset: { scale?: number }): number => (offset.scale === undefined ? PACK_SCALE[side] : offset.scale / 2)

const median = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? (sorted[middle] ?? 0) : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2
}

/**
 * How far, a side, the pack's way of placing a picture is from the games', in DS pixels: over every picture both
 * place, the pack's offset less the gap between its hold point and the games' origin at the pack's scale; the median of
 * them, across and down, and how many there were. One number a side (decision 487): what brings the pack's pictures
 * onto the same point as the games'.
 */
export function packGap(sources: readonly PointSource[]): Record<'front' | 'back', { x: number; y: number; count: number }> {
  const of = (side: 'front' | 'back'): { x: number; y: number; count: number } => {
    const both = sources.flatMap((source) => (source.side === side && source.games && source.pack ? [{ games: source.games, pack: source.pack }] : []))
    const scale = (offset: { scale?: number }): number => packScale(side, offset)
    return {
      x: median(both.map(({ games, pack }) => pack.offset.x - (pack.hold.x - games.x) * scale(pack.offset))),
      y: median(both.map(({ games, pack }) => pack.offset.y - (pack.hold.y - games.y) * scale(pack.offset))),
      count: both.length,
    }
  }
  return { front: of('front'), back: of('back') }
}

/**
 * The point a picture is held by, in its own pixels (decision 487): the games' origin of it where the games have it;
 * else the pack's hold point moved by its offset, less the gap a side, at the pack's scale; nothing when neither is known.
 */
export function pointOf(source: PointSource, gap: ReturnType<typeof packGap>): { x: number; y: number; from: 'games' | 'pack' } | undefined {
  if (source.games) return { ...source.games, from: 'games' }
  if (!source.pack) return undefined
  const { hold, offset } = source.pack
  const scale = packScale(source.side, offset)
  const between = gap[source.side]
  return { x: hold.x - (offset.x - between.x) / scale, y: hold.y - (offset.y - between.y) / scale, from: 'pack' }
}
