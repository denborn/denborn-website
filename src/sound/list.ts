/**
 * What the app knows of the sounds the build kept (`/sounds/list.json`,
 * written beside them by scripts/assets/sync-sounds.ts): where each of the
 * table's sounds is, each track with its name and loop, the tracks that play
 * by themselves, and each Pokémon's cry. It is fetched once, the first time a
 * sound is played; the app comes with it (the service worker's precache).
 * Without it there is no sound, and nothing else is missing.
 */
import { useEffect, useState } from 'react'
import type { MusicDefaults, TrackId } from './music'
import type { SoundFile } from './table'

export type TrackRole = 'mood' | 'battle' | 'victory' | 'evolution' | 'menu'

export interface ListedTrack {
  /** The soundtrack's own English title, or Showdown's with its game. */
  name: string
  url: string
  role: TrackRole
  /** Where it loops, in seconds, and over how long the jump is crossfaded. */
  loop?: { start: number; end: number; crossfade?: number }
}

export interface SoundList {
  /** Which version of the cries and of the music this is: a device keeps each in a cache named after it. */
  versions: { cries: string; music: string }
  /** The table's sounds, by name. */
  files: Record<SoundFile, string>
  tracks: Record<TrackId, ListedTrack>
  /** The tracks that play by themselves (decisions 453 to 455); the menu's while its pack is not yet pinned may be missing. */
  defaults: Omit<MusicDefaults, 'menu'> & { menu?: TrackId; evolution: TrackId }
  /** The cry of each species and form, by its id (decision 448). */
  cries: Record<string, string>
}

/** Where the list is served, beside the sounds. */
export const SOUND_LIST_URL = '/sounds/list.json'

let loading: Promise<SoundList> | undefined

/** The list, fetched once; a failed fetch can be tried again. */
export function loadSoundList(): Promise<SoundList> {
  loading ??= fetch(SOUND_LIST_URL).then(async (response) => {
    if (!response.ok) throw new Error(`The list of sounds could not be loaded (${response.status})`)
    const list = (await response.json()) as Partial<SoundList>
    if (!list.versions || !list.files || !list.tracks || !list.defaults || !list.cries) throw new Error('The list of sounds is not one')
    return list as SoundList
  })
  loading.catch(() => {
    loading = undefined
  })
  return loading
}

/** The list, once it has come; nothing before, nor where there is none. */
export function useSoundList(): SoundList | undefined {
  const [list, setList] = useState<SoundList>()
  useEffect(() => {
    let live = true
    loadSoundList().then(
      (loaded) => {
        if (live) setList(loaded)
      },
      // No list: no sound, and nothing else is missing.
      () => undefined,
    )
    return () => {
      live = false
    }
  }, [])
  return list
}
