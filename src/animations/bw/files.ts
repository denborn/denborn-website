/**
 * Black and White 2's own move animations as a device holds them while it
 * plays (decision 483): a move's script, the particle sets it loads with
 * their textures' picture decoded, the backgrounds it lays, each fetched once
 * and checked (a file from outside is untrusted). A move is played only once
 * all of it is here: one that is not yet when its step comes plays the fan
 * project's animation instead, or none; nothing waits on it.
 */
import type { AnimationList } from '../list'
import { type ParticleResource, particleResource } from './particle-resource'
import { type BwCheckedProgram, bwProgram } from './script'
import type { BwWorld } from './vm'

export interface LoadedParticles {
  resource: ParticleResource
  picture: HTMLImageElement
}

const programs = new Map<string, BwCheckedProgram>()
const particles = new Map<number, LoadedParticles>()
const backgrounds = new Map<string, HTMLImageElement>()
const fetching = new Map<string, Promise<unknown>>()

/** Once per address: a file that cannot be had is asked for again the next time. */
function once<T>(key: string, load: () => Promise<T | undefined>, keep: (value: T) => void): Promise<T | undefined> {
  let pending = fetching.get(key) as Promise<T | undefined> | undefined
  if (!pending) {
    pending = load()
      .catch(() => undefined)
      .then((value) => {
        if (value === undefined) fetching.delete(key)
        else keep(value)
        return value
      })
    fetching.set(key, pending)
  }
  return pending
}

async function picture(url: string): Promise<HTMLImageElement | undefined> {
  if (typeof Image === 'undefined') return undefined
  const image = new Image()
  image.src = url
  await image.decode()
  return image
}

function loadProgram(move: string, list: AnimationList): Promise<BwCheckedProgram | undefined> {
  const url = list.bw.moves[move]
  if (!url) return Promise.resolve(undefined)
  return once(
    `bw:${move}`,
    async () => {
      const response = await fetch(url)
      return response.ok ? bwProgram.parse(await response.json()) : undefined
    },
    (program) => programs.set(move, program),
  )
}

function loadParticles(set: number, list: AnimationList): Promise<LoadedParticles | undefined> {
  const entry = list.bw.particles[set]
  if (!entry) return Promise.resolve(undefined)
  return once(
    `bw-particles:${set}`,
    async () => {
      const response = await fetch(entry.url)
      if (!response.ok) return undefined
      const resource = particleResource.parse(await response.json())
      const image = await picture(entry.picture)
      return image ? { resource, picture: image } : undefined
    },
    (loaded) => particles.set(set, loaded),
  )
}

function loadBackground(key: string, url: string): Promise<HTMLImageElement | undefined> {
  return once(`bw-background:${key}`, () => picture(url), (image) => backgrounds.set(key, image))
}

/** The moves a script plays: its own, and those it changes to. */
function programsOf(move: string): string[] {
  const program = programs.get(move)
  const changed = program ? program.commands.flatMap(([op, target]) => (op === 'ChangeScript' && typeof target === 'string' ? [target] : [])) : []
  return [move, ...changed]
}

/** Gets moves' animations ready: their scripts, the particle sets and backgrounds they load. */
export function prepareBwMoves(moves: readonly string[], list: AnimationList): void {
  for (const move of new Set(moves)) {
    void loadProgram(move, list).then(async () => {
      for (const each of programsOf(move)) {
        const program = programs.get(each) ?? (await loadProgram(each, list))
        if (!program) continue
        for (const [op, first] of program.commands) {
          if (typeof first !== 'number') continue
          if (op === 'ParticleLoad') void loadParticles(first, list)
          if (op === 'LoadBg') {
            const background = list.bw.backgrounds[first]
            if (!background) continue
            void loadBackground(`${first}`, background.url)
            for (const [key, url] of Object.entries(background.palettes)) void loadBackground(`${first}:${key}`, url)
          }
        }
      }
    })
  }
}

/** A move's animation if all of it is here: its scripts, their particle sets and backgrounds. */
export function readyBwProgram(move: string, list: AnimationList): BwCheckedProgram | undefined {
  const program = programs.get(move)
  if (!program) return undefined
  for (const each of programsOf(move)) {
    const script = programs.get(each)
    if (!script) return undefined
    for (const [op, first] of script.commands) {
      if (typeof first !== 'number') continue
      if (op === 'ParticleLoad' && list.bw.particles[first] && !particles.has(first)) return undefined
      if (op === 'LoadBg' && list.bw.backgrounds[first] && !backgrounds.has(`${first}`)) return undefined
    }
  }
  return program
}

/** What the script machine reads besides its script. */
export function bwWorld(list: AnimationList): BwWorld {
  return {
    program: (move) => programs.get(move),
    particles: (set) => particles.get(set)?.resource,
    paletteAnimation: (file) => list.bw.paletteAnimations[file],
  }
}

/** A particle set's textures' picture. */
export const bwParticlePicture = (set: number): HTMLImageElement | undefined => particles.get(set)?.picture
/** A particle set's description. */
export const bwParticleResource = (set: number): ParticleResource | undefined => particles.get(set)?.resource
/** A background's picture: as drawn, or with a palette its animation puts in (`<animation>-<palette>`). */
export const bwBackground = (file: number, palette?: string): HTMLImageElement | undefined => (palette ? backgrounds.get(`${file}:${palette}`) : undefined) ?? backgrounds.get(`${file}`)
