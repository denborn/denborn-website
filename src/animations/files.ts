/**
 * The animations' files as a device holds them while it plays (decision 467):
 * each fetched once, checked against the app's schema (a file from outside is
 * untrusted), kept for the page's life; its sounds handed to the sound to
 * decode, and the sheets of the fight's own moves decoded ahead, so that a
 * fight's first animation plays on time. The shared ones' sheets are not
 * (decoded, they are about 100 MiB): they decode when first drawn. What was
 * decoded is let go when the fight ends. One not yet loaded when its step
 * comes is simply not played: nothing waits on it.
 */
import { type AnimationFile, animationFile } from './animation'
import type { AnimationList } from './list'

const fetching = new Map<string, Promise<AnimationFile | undefined>>()
const loaded = new Map<string, AnimationFile>()
/** The pictures decoded ahead (the sheets, the doll), by address, held so that the browser keeps them decoded. */
const decoded = new Map<string, HTMLImageElement>()

/** Has a picture decoded ahead, once: drawn when its moment comes, it shows at once. */
export function decodeAhead(url: string): void {
  if (typeof Image === 'undefined' || decoded.has(url)) return
  const image = new Image()
  image.src = url
  decoded.set(url, image)
  void image.decode().catch(() => decoded.delete(url))
}

/** An animation's file, fetched once; nothing when the list has no such animation or it cannot be had or read. */
export function loadAnimationFile(name: string, list: AnimationList, fetcher: typeof fetch = fetch): Promise<AnimationFile | undefined> {
  const url = list.animations[name]
  if (!url) return Promise.resolve(undefined)
  let pending = fetching.get(name)
  if (!pending) {
    pending = fetcher(url)
      .then(async (response) => (response.ok ? animationFile.parse(await response.json()) : undefined))
      .catch(() => undefined)
      .then((file) => {
        if (file) loaded.set(name, file)
        else fetching.delete(name)
        return file
      })
    fetching.set(name, pending)
  }
  return pending
}

/** An animation's file if it is loaded already. */
export function loadedAnimationFile(name: string): AnimationFile | undefined {
  return loaded.get(name)
}

/** The sheets and sounds a file draws and plays. */
export function filesOf(file: AnimationFile): { sheets: string[]; sounds: string[] } {
  const sheets = new Set<string>()
  const sounds = new Set<string>()
  for (const part of file.parts) {
    if (part.sheet) sheets.add(part.sheet)
    for (const timing of part.timings) {
      if (timing.kind === 'sound' && timing.sound) sounds.add(timing.sound)
      if (timing.kind === 'set' && timing.picture) sheets.add(timing.picture)
    }
  }
  return { sheets: [...sheets], sounds: [...sounds] }
}

/** Gets a fight's own animations ready to play: their files fetched, their sheets decoded, their sounds handed to `prepareSounds`. */
export function prepareAnimations(names: readonly string[], list: AnimationList, prepareSounds: (ids: readonly string[]) => void): void {
  for (const name of new Set(names)) {
    void loadAnimationFile(name, list).then((file) => {
      if (!file) return
      const { sheets, sounds } = filesOf(file)
      prepareSounds(sounds)
      for (const id of sheets) {
        const sheet = list.sheets[id]
        if (sheet) decodeAhead(sheet.url)
      }
    })
  }
}

/** Gets animations a fight may play ready without decoding their sheets: their files fetched, their sounds handed to `prepareSounds`. */
export function fetchAnimations(names: readonly string[], list: AnimationList, prepareSounds: (ids: readonly string[]) => void): void {
  for (const name of new Set(names)) {
    void loadAnimationFile(name, list).then((file) => {
      if (file) prepareSounds(filesOf(file).sounds)
    })
  }
}

/** Lets go of the pictures decoded ahead: the fight is over. */
export function forgetDecoded(): void {
  decoded.clear()
}
