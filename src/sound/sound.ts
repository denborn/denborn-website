/**
 * The game's sound (decision 440), the one module screens talk to. A screen
 * says what happened (cues.ts) and where the player is (a music place,
 * music.ts); this module decides what is heard, through the one table
 * (table.ts), at the device's volumes (volume.ts), when the browser allows
 * (gate.ts), and plays it (web-audio.ts). Sound is presentation: nothing of
 * the game waits on it or depends on it, and a device with no sound loses
 * nothing it needs.
 *
 * - Nothing plays before the first tap or key; that tap starts the audio,
 *   and is itself heard.
 * - A press of any key is heard, from one listener over the whole page: a
 *   key that goes back says so (`data-sound="back"`), one that moves through
 *   choices is the cursor (`data-sound="cursor"`), one that makes a sound of
 *   its own says none (`data-sound="none"`).
 * - Of the cues of one frame, the strongest of the interface's is heard
 *   (frame-rule.ts).
 * - The music is the last place claimed (a session, a fight), else the
 *   menu's; asking again for what plays changes nothing. A jingle pauses it,
 *   and it comes back where it was.
 */
import { useEffect, useSyncExternalStore } from 'react'
import type { SoundCue } from './cues'
import { heardInFrame } from './frame-rule'
import { type Gate, awaitsGesture, fateOf } from './gate'
import { loadAnimationList } from '../animations/list'
import { type ListedTrack, type SoundList, loadSoundList } from './list'
import { type MusicChoice, type MusicPlace, SILENCE, type TrackId, musicNow } from './music'
import { type Keeping, type SoundStore, browserSoundStore } from './sound-store'
import { type SoundFile, type SoundRef, soundOf } from './table'
import { SOUND_KINDS, type SoundChoices, type SoundKind, gainOf, soundChoices, subscribeSoundChoices } from './volume'
import { type AudioOut, createWebAudio } from './web-audio'

/** What the sound needs of the browser: handed in, so that a test can hand in its own. */
export interface SoundDeps {
  /** The browser's audio, made at the first tap; nothing where there is none. */
  makeOut: () => AudioOut | undefined
  list: () => Promise<SoundList>
  /** The sounds of a fight's animations, by their id: kept beside the animations (decision 467), not in the sounds' list. */
  animationSounds: () => Promise<Readonly<Record<string, string>>>
  store: (versions: SoundList['versions']) => SoundStore
  /** Runs `run` once the cues of this frame have all been asked. */
  nextFrame: (run: () => void) => void
  choices: { get: () => SoundChoices; subscribe: (listener: () => void) => () => void }
  /** The page: whether it is hidden, and its events, listened to before anything else sees them. */
  page: { hidden: () => boolean; listen: (type: string, listener: (event: Event) => void) => void }
}

/** What plays now, for the status bar (decision 444): a track by its name, or the game master's silence. */
export type NowPlaying = { id: TrackId; name: string } | { id: typeof SILENCE }

export interface Sound {
  /** Listens to the page: the first tap, every press, the page hidden and shown, the volumes. */
  start: () => void
  cue: (cue: SoundCue) => void
  /** Decodes the sounds of animations about to play, by their id, so that each is heard on time (an animation's is heard only once decoded). */
  prepare: (animationSounds: readonly string[]) => void
  /** Claims the music for a place; gives what lets it go. The last place claimed is heard. */
  claimMusic: (place: MusicPlace) => () => void
  /** The title's rain, heard while it falls (decision 459). */
  rain: (falling: boolean) => void
  playing: () => NowPlaying | undefined
  /** Calls `listener` whenever what plays changes; returns what stops it. */
  subscribe: (listener: () => void) => () => void
}

/** A cry lowered, as a Pokémon falling cries in the games. */
const LOWERED_RATE = 0.8
/** How many decoded cries are kept at once: a fight names a dozen, a list of characters a few more. */
const CRIES_KEPT = 64
/** How many decoded sounds of animations are kept at once: a fight's moves and shared animations name a few dozen. */
const ANIMATION_SOUNDS_KEPT = 160

export function createSound(deps: SoundDeps): Sound {
  let out: AudioOut | undefined
  let tried = false
  let resuming: Promise<void> | undefined
  let list: Promise<SoundList> | undefined
  let store: SoundStore | undefined
  const listOf = (): Promise<SoundList> => (list ??= deps.list())
  const storeOf = async (): Promise<SoundStore> => (store ??= deps.store((await listOf()).versions))

  const gate = (): Gate => ({ audio: out ? out.state() : tried ? 'unavailable' : 'suspended', hidden: deps.page.hidden() })
  const gains = (): Record<SoundKind, number> => {
    const choices = deps.choices.get()
    return Object.fromEntries(SOUND_KINDS.map((kind) => [kind, gainOf(kind, choices)])) as Record<SoundKind, number>
  }

  // --- What is decoded --------------------------------------------------------
  const decoded = new Map<string, Promise<AudioBuffer>>()
  /** The sounds decoded already, by URL: an animation's is heard only from here. */
  const ready = new Map<string, AudioBuffer>()
  /** Lets the oldest go of the sounds of one folder past so many: cries, animations' sounds. */
  const trim = (folder: string, kept: number): void => {
    const held = [...decoded.keys()].filter((key) => key.includes(folder))
    for (const oldest of held.slice(0, Math.max(0, held.length - kept))) {
      decoded.delete(oldest)
      ready.delete(oldest)
    }
  }
  /** A sound decoded. A music is decoded when it plays and let go after, the menu's too: only short sounds are kept decoded, the cries and the animations' sounds a few at a time, the last used kept longest. */
  const bufferOf = async (url: string, keeping: Keeping, music = false): Promise<AudioBuffer> => {
    const kept = decoded.get(url)
    if (kept) {
      decoded.delete(url)
      decoded.set(url, kept)
      return kept
    }
    const audio = out
    if (!audio) throw new Error('no audio')
    const buffer = (await storeOf()).bytes(url, keeping).then((bytes) => audio.decode(bytes))
    if (!music) {
      decoded.set(url, buffer)
      trim('/cries/', CRIES_KEPT)
      trim('/animations/', ANIMATION_SOUNDS_KEPT)
      buffer.then(
        (done) => {
          if (decoded.get(url) === buffer) ready.set(url, done)
        },
        () => decoded.delete(url),
      )
    }
    return buffer
  }
  let animationSounds: Promise<Readonly<Record<string, string>>> | undefined
  const none: Readonly<Record<string, string>> = {}
  const animationSoundUrl = async (id: string): Promise<string | undefined> => (await (animationSounds ??= deps.animationSounds().catch(() => none)))[id]
  /** The animations' sounds asked for before the audio could decode: decoded once it can. */
  let preparing: string[] = []
  const prepare = (ids: readonly string[]): void => {
    if (!out) {
      preparing = [...new Set([...preparing, ...ids])]
      return
    }
    for (const id of ids) {
      void animationSoundUrl(id)
        .then((url) => (url === undefined ? undefined : bufferOf(url, 'app')))
        .catch(() => undefined)
    }
  }
  const fileUrl = async (file: SoundFile): Promise<string> => (await listOf()).files[file]

  // --- What is told to whoever shows what plays -------------------------------
  const listeners = new Set<() => void>()
  let shown: NowPlaying | undefined
  const tell = (): void => {
    for (const listener of listeners) listener()
  }

  // --- The music ---------------------------------------------------------------
  const claims: { place: MusicPlace }[] = []
  /** The music wanted now, and whether it is heard yet. */
  let wanted: MusicChoice | undefined
  let heard: MusicChoice | undefined
  /** A jingle playing, and the music it paused: what it was, and where. */
  let jingle: { paused: MusicChoice | undefined; at: number | undefined } | undefined

  const trackOf = async (choice: MusicChoice | undefined): Promise<ListedTrack | undefined> => (choice && choice !== SILENCE ? (await listOf()).tracks[choice] : undefined)

  const playMusic = async (from = 0): Promise<void> => {
    const choice = wanted
    if (!out || jingle || fateOf('music', gate()) !== 'play' || choice === heard) return
    heard = choice
    const track = await trackOf(choice)
    if (!track) {
      out.music(undefined)
      return
    }
    const buffer = await bufferOf(track.url, track.role === 'menu' ? 'app' : 'music', true).catch(() => undefined)
    // Changed meanwhile, or could not be had: what is wanted now plays, or nothing.
    if (wanted !== choice || !buffer) {
      if (!buffer) heard = undefined
      return
    }
    out.music({ buffer, loop: track.loop, from })
  }

  /** Whether the page is listened to: until then a claim is only remembered, and nothing is fetched. */
  let started = false

  const want = async (): Promise<void> => {
    if (!started) return
    const sounds = await listOf()
    const place = claims.at(-1)?.place ?? { at: 'outside' }
    // The menu's music while its pack is not yet pinned: none.
    const choice = musicNow(place, { ...sounds.defaults, menu: sounds.defaults.menu ?? SILENCE })
    if (choice === wanted) return
    wanted = choice
    const track = await trackOf(choice)
    shown = choice === SILENCE ? { id: SILENCE } : track ? { id: choice, name: track.name } : undefined
    tell()
    await playMusic()
  }

  const playJingle = async (file: SoundFile): Promise<void> => {
    if (!out) return
    const buffer = await bufferOf(await fileUrl(file), 'app')
    const at = out.musicAt()
    jingle = { paused: heard, at }
    heard = undefined
    out.music(undefined)
    out.play(buffer, 'music', {
      ended: () => {
        const paused = jingle
        jingle = undefined
        // The music it paused comes back where it was; another wanted meanwhile starts from its beginning.
        void playMusic(paused && paused.paused === wanted ? (paused.at ?? 0) : 0)
      },
    })
  }

  // --- The cues -----------------------------------------------------------------
  const play = async (ref: SoundRef): Promise<void> => {
    if (!out || fateOf('sound', gate()) !== 'play') return
    if ('made' in ref) {
      out.thunder()
      return
    }
    if ('jingle' in ref) {
      await playJingle(ref.jingle)
      return
    }
    if ('cry' in ref) {
      const url = (await listOf()).cries[ref.cry]
      if (url) out.play(await bufferOf(url, 'cries'), 'cries', { rate: ref.lowered ? LOWERED_RATE : 1 })
      return
    }
    if ('animation' in ref) {
      const url = await animationSoundUrl(ref.animation)
      if (!url) return
      const buffer = ready.get(url)
      // Not decoded yet: it would be heard late, so it is not; it is decoded for the next time.
      if (!buffer) {
        void bufferOf(url, 'app').catch(() => undefined)
        return
      }
      void bufferOf(url, 'app')
      out.play(buffer, ref.kind, { rate: ref.pitch / 100, gain: ref.volume / 100 })
      return
    }
    out.play(await bufferOf(await fileUrl(ref.file), 'app'), ref.kind)
  }

  let frame: SoundCue[] = []
  const flush = async (): Promise<void> => {
    const cues = heardInFrame(frame)
    frame = []
    // The tap that started the audio is heard once it has.
    if (resuming) await resuming.catch(() => undefined)
    for (const cue of cues) void play(soundOf(cue)).catch(() => undefined)
  }

  // --- The page -------------------------------------------------------------------
  let raining = false
  const weather = (): void => {
    if (out && fateOf('sound', gate()) === 'play') out.rain(raining)
  }

  const onGesture = (event: Event): void => {
    if (!event.isTrusted) return
    if (!tried) {
      tried = true
      out = deps.makeOut()
      out?.gains(gains())
      out?.onState(() => {
        if (out?.state() === 'running') void playMusic()
        weather()
      })
      void want().catch(() => undefined)
      if (out) prepare(preparing.splice(0))
    }
    if (out && awaitsGesture(gate())) {
      resuming = out.resume().finally(() => {
        resuming = undefined
      })
    }
  }

  const onPress = (event: Event): void => {
    const target = event.target as Partial<Pick<Element, 'closest'>> | null
    if (!event.isTrusted || typeof target?.closest !== 'function') return
    const key = target.closest('button, a[href]')
    if (!key) return
    const said = key.getAttribute('data-sound')
    if (said === 'none') return
    sound.cue({ cue: said === 'back' ? 'back' : said === 'cursor' ? 'cursor' : 'press' })
  }

  const sound: Sound = {
    start: () => {
      if (started) return
      started = true
      for (const type of ['click', 'pointerup', 'touchend', 'keydown']) deps.page.listen(type, onGesture)
      deps.page.listen('click', onPress)
      deps.page.listen('visibilitychange', () => {
        out?.hide(deps.page.hidden())
        weather()
      })
      deps.choices.subscribe(() => out?.gains(gains()))
    },
    cue: (cue) => {
      // Asked while hidden: dropped now, or the frame the page next draws would play it all at once.
      if (deps.page.hidden()) return
      if (frame.length === 0) deps.nextFrame(() => void flush())
      frame.push(cue)
    },
    prepare,
    claimMusic: (place) => {
      const claim = { place }
      claims.push(claim)
      void want().catch(() => undefined)
      return () => {
        const at = claims.indexOf(claim)
        if (at >= 0) claims.splice(at, 1)
        void want().catch(() => undefined)
      }
    },
    rain: (falling) => {
      raining = falling
      weather()
    },
    playing: () => shown,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
  return sound
}

/** The app's sound, on the browser's own audio, caches and page. */
export const sound: Sound = createSound({
  makeOut: createWebAudio,
  list: loadSoundList,
  animationSounds: async () => (await loadAnimationList()).sounds,
  store: browserSoundStore,
  nextFrame: (run) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => run()) : setTimeout(run, 0)),
  choices: { get: soundChoices, subscribe: subscribeSoundChoices },
  page: {
    hidden: () => typeof document !== 'undefined' && document.hidden,
    listen: (type, listener) => {
      if (typeof document === 'undefined') return
      const target = type === 'visibilitychange' ? document : window
      target.addEventListener(type, listener, { capture: true })
    },
  },
})

/** What plays now, as the app's sound tells it. */
export function useNowPlaying(): NowPlaying | undefined {
  return useSyncExternalStore(sound.subscribe, sound.playing)
}

/** Claims the music for a place for as long as the screen that calls it shows (decisions 453 to 455); nothing for no place. */
export function useMusicPlace(place: MusicPlace | undefined): void {
  // The place as text: a place made again at each drawing is the same place.
  const key = place && JSON.stringify(place)
  useEffect(() => {
    if (key === undefined) return
    return sound.claimMusic(JSON.parse(key) as MusicPlace)
  }, [key])
}
