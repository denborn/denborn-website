/**
 * The sounds' lock (data-sources/sounds.lock.json) and the list the app reads
 * of them (public/sounds/list.json).
 *
 * Two sources reach the build (decisions 452 and 460): Pokémon Showdown's
 * site, for its battle themes and the cries, each file pinned by its
 * SHA-256; and one archive attached to a release of this repository, for
 * everything made here when the sounds are pinned: the soundtracks' tracks
 * cut at their loop, Pokémon Essentials' and the fan project's sounds made
 * WAV, the menu's music made one file. No sound is committed.
 *
 * Files are laid out under public/sounds/ by how a device keeps them
 * (decision 457): `precache/` comes with the app, `cries/` and `music/` are
 * kept by the page, in caches of their own.
 */
import type { TrackRole } from '../../../src/sound/list.ts'
import type { SoundFile } from '../../../src/sound/table.ts'

export type { ListedTrack, SoundList, TrackRole } from '../../../src/sound/list.ts'

/** A loop in samples at the rate it was measured at, which the player turns into seconds; and how long its jump is crossfaded, in seconds (src/sound/music.ts). */
export interface SampleLoop {
  start: number
  end: number
  rate: number
  crossfade?: number
}

export interface SoundLock {
  showdown: {
    /** Where its files are served: `audio/<file>` and `audio/cries/<file>`. */
    base: string
    credit: string
    /** Its battle themes, by track id: the file, its SHA-256, and its loop as measured here. */
    themes: Record<string, { file: string; sha256: string; loop: SampleLoop }>
    /** SHA-256 of each cry kept, by file name. */
    cries: Record<string, string>
    /** The cry of each species and form of the game data, by its id: a form has its own where Showdown does, else its species' (decision 448). */
    cryOf: Record<string, string>
  }
  release: {
    repository: string
    tag: string
    /** The archive the build downloads, once one is written. */
    asset?: string
    sha256?: string
    /** Each file of the archive, by its path under public/sounds/: its SHA-256, its loop when it has one, and what it was made from. */
    files: Record<string, { sha256: string; loop?: SampleLoop; from: string }>
  }
}

/** Where each of the table's sounds is kept under public/sounds/: they all come with the app. */
export const soundFilePath = (file: SoundFile): string => `precache/${file}.${file.startsWith('jingle.') ? 'mp3' : 'wav'}`
export const trackPath = (id: string, role: TrackRole): string => `${role === 'menu' ? 'precache' : 'music'}/${id}.mp3`
export const cryPath = (file: string): string => `cries/${file}`

/** A loop's samples as seconds, to the microsecond. */
export const loopSeconds = (loop: SampleLoop): { start: number; end: number; crossfade?: number } => ({
  start: Math.round((loop.start / loop.rate) * 1e6) / 1e6,
  end: Math.round((loop.end / loop.rate) * 1e6) / 1e6,
  ...(loop.crossfade ? { crossfade: loop.crossfade } : {}),
})
