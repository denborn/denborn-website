/**
 * The animations of Pokémon Essentials, as its file `PkmnAnimations.rxdata`
 * holds them (decision 438), turned from Ruby's objects into plain data. What
 * each field means is Essentials' own (v21.1, `ea7b5d56`, the animation
 * player of `011_Battle/007_Other battle code/`), read there; nothing of its
 * code is taken. A class, a field or a value it does not know stops the
 * reading, so that nothing is guessed: it is looked into, and added here.
 */
import { type RubyArray, type RubyObject, type RubyValue, rubyText } from './marshal.ts'

/** One picture of a frame. Cells 0 and 1 of a frame are the user's and the target's own sprites. */
export interface EssentialsCell {
  x: number
  y: number
  /** Percent. */
  zoomX: number
  zoomY: number
  /** Degrees, counter-clockwise on the screen. */
  angle: number
  mirror: boolean
  /** 0 normal, 1 added, 2 taken away. */
  blend: 0 | 1 | 2
  visible: boolean
  /** A cell of the sheet from 0, or −1 the user's sprite, −2 the target's. */
  pattern: number
  /** 0 to 255. */
  opacity: number
  /** Red, green, blue and how much of it, each 0 to 255: the picture drawn towards that colour. */
  color: [number, number, number, number]
  /** Red, green, blue added (−255 to 255), and grey. */
  tone: [number, number, number, number]
  /** 0 behind everything, 1 in front of everything, 2 just behind its focus, 3 just in front of it. */
  priority: 0 | 1 | 2 | 3
  /** What its place is measured from: 1 the target, 2 the user, 3 the line from one to the other, 4 the screen. */
  focus: 1 | 2 | 3 | 4
}

/** Something that happens at a frame: a sound played (0), or a background (1, 2) or foreground (3, 4) set or changed. */
export interface EssentialsTiming {
  frame: number
  type: 0 | 1 | 2 | 3 | 4
  /** The sound's or the picture's file, without folder; empty for a sound means the user's cry. */
  name: string
  volume: number
  pitch: number
  /** Where the background goes, how opaque and of what colour, when set; `null` where the timing leaves it. */
  bgX: number | null
  bgY: number | null
  opacity: number | null
  color: [number | null, number | null, number | null, number | null]
  /** Frames a change takes. */
  duration: number
}

export interface EssentialsAnimation {
  /** Its place in the file, which Essentials counts from for an animation's later parts. */
  index: number
  id: number
  name: string
  /** The sheet, a file of `Graphics/Animations/` without its extension. */
  graphic: string
  hue: number
  /** Each frame's cells; a cell left empty is `null`. */
  frames: (EssentialsCell | null)[][]
  timings: EssentialsTiming[]
}

export interface EssentialsAnimations {
  /** Every place of the file, `null` where it is empty. */
  animations: (EssentialsAnimation | null)[]
}

/** Why the reading stopped, and where. */
export class AnimationReadingError extends Error {
  constructor(message: string, where: string) {
    super(`${where}: ${message}`)
    this.name = 'AnimationReadingError'
  }
}

const ANIMATION_FIELDS = new Set(['@id', '@name', '@graphic', '@hue', '@position', '@array', '@timing', '@scope', '@speed'])
const TIMING_FIELDS = new Set([
  '@frame', '@timingType', '@name', '@volume', '@pitch', '@bgX', '@bgY', '@opacity',
  '@colorRed', '@colorGreen', '@colorBlue', '@colorAlpha', '@duration', '@flashScope', '@flashColor', '@flashDuration',
])
/** A cell's 27 places, as Essentials' `AnimFrame` numbers them; 9 and 10 are never given a meaning. */
const CELL_LENGTH = 27
const UNUSED = new Set([9, 10])

/**
 * The animations of a file read by `readMarshal`. `readPast` names fields of an animation that are not known yet and
 * are passed over: for a report of what else the file holds, never for converting it.
 */
export function essentialsAnimations(root: RubyValue, readPast: ReadonlySet<string> = new Set()): EssentialsAnimations {
  const list = arrayOf(root, 'the file')
  if (list.className !== 'PBAnimations') throw new AnimationReadingError(`a ${list.className ?? 'plain array'}, not PBAnimations`, 'the file')
  if (list.items.length > 0) throw new AnimationReadingError('animations kept in the array itself, not in @array', 'the file')
  knownFields(list.ivars, new Set(['@array', '@selected']), 'the file')
  const places = arrayOf(list.ivars?.get('@array') ?? null, 'the file\'s @array')
  return { animations: places.items.map((place, index) => (place === null ? null : essentialsAnimation(place, index, readPast))) }
}

/** The places of a file read by `readMarshal`, each still as Ruby objects: for a report that reads them one by one. */
export function animationPlaces(root: RubyValue): RubyValue[] {
  const list = arrayOf(root, 'the file')
  return arrayOf(list.ivars?.get('@array') ?? null, "the file's @array").items
}

/** One place of the file, its index being its place: an animation, or a stop. */
export function essentialsAnimation(value: RubyValue, index: number, readPast: ReadonlySet<string> = new Set()): EssentialsAnimation {
  const known = new Set([...ANIMATION_FIELDS, ...readPast])
  let where = `animation ${index}`
  const array = arrayOf(value, where)
  if (array.className !== 'PBAnimation') throw new AnimationReadingError(`a ${array.className ?? 'plain array'}, not PBAnimation`, where)
  if (array.items.length > 0) throw new AnimationReadingError('frames kept in the array itself, not in @array', where)
  const fields = array.ivars ?? new Map<string, RubyValue>()
  const name = textOf(fields.get('@name') ?? null, where)
  where = `animation ${index} "${name}"`
  knownFields(fields, known, where)
  const frames = arrayOf(fields.get('@array') ?? null, `${where}, its frames`).items.map((frame, f) =>
    arrayOf(frame, `${where}, frame ${f}`).items.map((cell, c) => (cell === null ? null : cellOf(cell, `${where}, frame ${f}, cell ${c}`))),
  )
  const timings = arrayOf(fields.get('@timing') ?? null, `${where}, its timings`).items.map((timing, t) => timingOf(timing, `${where}, timing ${t}`))
  return {
    index,
    id: numberOf(fields.get('@id') ?? null, `${where}, @id`),
    name,
    graphic: textOf(fields.get('@graphic') ?? null, `${where}, @graphic`),
    hue: numberOf(fields.get('@hue') ?? null, `${where}, @hue`),
    frames,
    timings,
  }
}

function cellOf(value: RubyValue, where: string): EssentialsCell {
  const slots = arrayOf(value, where).items
  if (slots.length !== CELL_LENGTH) throw new AnimationReadingError(`${slots.length} places, not ${CELL_LENGTH}`, where)
  const at = (place: number): number => {
    const slot = slots[place] ?? null
    if (typeof slot !== 'number' || !Number.isFinite(slot)) throw new AnimationReadingError(`place ${place} is ${describe(slot)}, not a number`, where)
    return slot
  }
  slots.forEach((slot, place) => {
    if (UNUSED.has(place) && slot !== null && typeof slot !== 'number') throw new AnimationReadingError(`place ${place} is ${describe(slot)}`, where)
  })
  const blend = at(5)
  const priority = at(25)
  const focus = at(26)
  if (blend !== 0 && blend !== 1 && blend !== 2) throw new AnimationReadingError(`blend ${blend}`, where)
  if (priority !== 0 && priority !== 1 && priority !== 2 && priority !== 3) throw new AnimationReadingError(`priority ${priority}`, where)
  if (focus !== 1 && focus !== 2 && focus !== 3 && focus !== 4) throw new AnimationReadingError(`focus ${focus}`, where)
  return {
    x: at(0),
    y: at(1),
    zoomX: at(2),
    angle: at(3),
    mirror: at(4) > 0,
    blend,
    visible: at(6) === 1,
    pattern: at(7),
    opacity: at(8),
    zoomY: at(11),
    color: [at(12), at(13), at(14), at(15)],
    tone: [at(16), at(17), at(18), at(19)],
    priority,
    focus,
  }
}

function timingOf(value: RubyValue, where: string): EssentialsTiming {
  if (value === null || typeof value !== 'object' || value.kind !== 'object' || value.className !== 'PBAnimTiming') {
    throw new AnimationReadingError(`${describe(value)}, not a PBAnimTiming`, where)
  }
  const object: RubyObject = value
  knownFields(object.ivars, TIMING_FIELDS, where)
  const field = (name: string): RubyValue => object.ivars.get(name) ?? null
  const optional = (name: string): number | null => (field(name) === null ? null : numberOf(field(name), `${where}, ${name}`))
  // Essentials counts a missing type as 0 and a missing duration as 5.
  const type = field('@timingType') === null ? 0 : numberOf(field('@timingType'), `${where}, @timingType`)
  if (type !== 0 && type !== 1 && type !== 2 && type !== 3 && type !== 4) throw new AnimationReadingError(`type ${type}`, where)
  const flashColor = field('@flashColor')
  if (flashColor !== null && (typeof flashColor !== 'object' || flashColor.kind !== 'user' || flashColor.className !== 'Color' || flashColor.bytes.length !== 32)) {
    throw new AnimationReadingError(`@flashColor is ${describe(flashColor)}`, where)
  }
  return {
    frame: numberOf(field('@frame'), `${where}, @frame`),
    type,
    name: field('@name') === null ? '' : textOf(field('@name'), `${where}, @name`),
    volume: optional('@volume') ?? 80,
    pitch: optional('@pitch') ?? 100,
    bgX: optional('@bgX'),
    bgY: optional('@bgY'),
    opacity: optional('@opacity'),
    color: [optional('@colorRed'), optional('@colorGreen'), optional('@colorBlue'), optional('@colorAlpha')],
    duration: optional('@duration') ?? 5,
  }
}

/** The name a place of the file bears, read without reading the rest of it; empty when it has none. */
export function animationName(place: RubyValue): string {
  if (place === null || typeof place !== 'object' || place.kind !== 'array') return ''
  const name = place.ivars?.get('@name')
  return name !== undefined && name !== null && typeof name === 'object' && name.kind === 'string' ? rubyText(name) : ''
}

/**
 * Whether a place of that name is a later part of the animation before it: no prefix (`Move:`, `OppMove:`,
 * `Common:`), as "Barrage hit 2" or "Fly charging". A section's title ("~ Gen 1 Moves ~"), an unnamed place and one
 * named a placeholder are not.
 */
export function isLaterPart(name: string): boolean {
  const trimmed = name.trim()
  return !/^(Move|OppMove|Common):/.test(trimmed) && trimmed !== '' && !/^~.*~$/.test(trimmed) && !/placeholder/i.test(trimmed)
}

/** Essentials' frames a second. */
const FPS = 20

/**
 * The most flashes any one second of an animation holds, on its background or its foreground, counted as WCAG 2.3.1
 * counts them (decision 479): a flash is a pair of opposing changes. A plane set at once, or changed within a frame,
 * changes; several timings on one frame are one change; a change over several frames is a fade.
 */
export function flashesInASecond(animation: Pick<EssentialsAnimation, 'timings'>): number {
  let most = 0
  for (const [set, change] of [[1, 2], [3, 4]] as const) {
    const frames = [...new Set(animation.timings.filter((timing) => timing.type === set || (timing.type === change && timing.duration <= 1)).map((timing) => timing.frame))].sort((a, b) => a - b)
    for (const start of frames) most = Math.max(most, Math.floor(frames.filter((frame) => frame >= start && frame < start + FPS).length / 2))
  }
  return most
}

/** An RGSS Color as its `_dump` writes it: red, green, blue and alpha, four little-endian doubles. */
export function colorOf(bytes: Uint8Array): [number, number, number, number] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return [view.getFloat64(0, true), view.getFloat64(8, true), view.getFloat64(16, true), view.getFloat64(24, true)]
}

function knownFields(fields: ReadonlyMap<string, RubyValue> | undefined, known: ReadonlySet<string>, where: string): void {
  for (const name of fields?.keys() ?? []) if (!known.has(name)) throw new AnimationReadingError(`a field ${name} this reader does not know`, where)
}

function arrayOf(value: RubyValue, where: string): RubyArray {
  if (value === null || typeof value !== 'object' || value.kind !== 'array') throw new AnimationReadingError(`${describe(value)}, not an array`, where)
  return value
}

function numberOf(value: RubyValue, where: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new AnimationReadingError(`${describe(value)}, not a number`, where)
  return value
}

function textOf(value: RubyValue, where: string): string {
  if (value === null || typeof value !== 'object' || value.kind !== 'string') throw new AnimationReadingError(`${describe(value)}, not a string`, where)
  return rubyText(value)
}

function describe(value: RubyValue): string {
  if (value === null) return 'nil'
  if (typeof value !== 'object') return `${typeof value} ${String(value)}`
  return 'className' in value && value.className ? `a ${value.kind} of ${value.className}` : `a ${value.kind}`
}
