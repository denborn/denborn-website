/**
 * The browser's audio, the one place the app touches it (Web Audio). One
 * context, a gain over everything and one for each kind of sound (decision
 * 442); a short sound plays and is gone; one music at a time loops between
 * its two points, the jump crossfaded where the loop is only alike (deck.ts);
 * a jingle pauses the music and it comes back where it was (decision 447);
 * the title's rain and thunder are made here, in 8-bit style (decision 459).
 *
 * What to play, and whether it may be heard, is decided elsewhere (sound.ts):
 * this module only plays it.
 */
import { type Copy, handover, standing } from './deck'
import type { AudioState } from './gate'
import type { Loop } from './music'
import type { SoundKind } from './volume'

export interface AudioOut {
  state: () => AudioState
  /** Asks the browser to start the audio: only heard from within a tap or a key. */
  resume: () => Promise<void>
  /** Calls `listener` whenever the audio's state changes; returns what stops it. */
  onState: (listener: () => void) => () => void
  /** Stops all sound while the page is hidden, and starts it again when shown. */
  hide: (hidden: boolean) => void
  gains: (gains: Readonly<Record<SoundKind, number>>) => void
  decode: (bytes: ArrayBuffer) => Promise<AudioBuffer>
  /** Plays a sound once, slower when `rate` is under 1, quieter when `gain` is (1 as it is). Gives what stops it early, and calls `ended` when it is over. */
  play: (buffer: AudioBuffer, kind: SoundKind, options?: { rate?: number; gain?: number; ended?: () => void }) => () => void
  /** Plays a music, the one before fading out; `undefined` for silence. `from` is where in the track it starts, in seconds. */
  music: (track: { buffer: AudioBuffer; loop?: Loop | undefined; from?: number } | undefined) => void
  /** Where in its track the music stands, in seconds, if one plays. */
  musicAt: () => number | undefined
  rain: (falling: boolean) => void
  thunder: () => void
}

/** How long the music before fades out when another starts, and how long a music fades in, in seconds. */
const MUSIC_OUT = 0.4
const MUSIC_IN = 0.02
/** How long before a loop's handover it is scheduled, in seconds: timers are late, the audio's own clock is not. */
const LOOKAHEAD = 1
/** How much of a track is kept after its loop's end, in seconds: what a crossfade or a late decoder may reach. */
const PAST_THE_LOOP = 1
/** How long a change of volume takes, in seconds: an instant one clicks. */
const GAIN_RAMP = 0.05
/** The rain's and the thunder's loudness, at the effects' full volume. */
const RAIN_LEVEL = 0.12
const THUNDER_LEVEL = 0.8

/** The browser's audio, or nothing where it has none. */
export function createWebAudio(): AudioOut | undefined {
  if (!('AudioContext' in globalThis)) return undefined
  const Context = globalThis.AudioContext
  // Heard as the phone's own sounds are: the silent switch silences it, and music the player has on keeps playing.
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
  if (session) session.type = 'ambient'
  const context = new Context()
  const master = context.createGain()
  master.connect(context.destination)
  const kinds = {} as Record<SoundKind, GainNode>
  for (const kind of ['music', 'effects', 'cries', 'interface'] as const) {
    kinds[kind] = context.createGain()
    kinds[kind].connect(master)
  }
  const listeners = new Set<() => void>()
  context.onstatechange = () => {
    for (const listener of listeners) listener()
  }
  let hiddenWhileRunning = false

  return {
    state: () => context.state,
    resume: () => context.resume(),
    onState: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    hide: (hidden) => {
      if (hidden && context.state === 'running') {
        hiddenWhileRunning = true
        void context.suspend()
      } else if (!hidden && hiddenWhileRunning) {
        hiddenWhileRunning = false
        void context.resume()
      }
    },
    gains: (gains) => {
      for (const kind of Object.keys(kinds) as SoundKind[]) kinds[kind].gain.setTargetAtTime(gains[kind], context.currentTime, GAIN_RAMP / 3)
    },
    decode: (bytes) => context.decodeAudioData(bytes),
    play: (buffer, kind, options = {}) => {
      const source = context.createBufferSource()
      source.buffer = buffer
      source.playbackRate.value = options.rate ?? 1
      // A sound of its own volume goes through a gain of its own, on its way to its kind's.
      const own = options.gain !== undefined && options.gain !== 1 ? context.createGain() : undefined
      if (own) {
        own.gain.value = options.gain ?? 1
        source.connect(own).connect(kinds[kind])
      } else source.connect(kinds[kind])
      source.onended = () => {
        source.disconnect()
        own?.disconnect()
        options.ended?.()
      }
      source.start()
      return () => source.stop()
    },
    ...musicDeck(context, kinds.music),
    ...weather(context, kinds.effects),
  }
}

/** One music at a time. */
function musicDeck(context: AudioContext, out: GainNode): Pick<AudioOut, 'music' | 'musicAt'> {
  interface Playing {
    buffer: AudioBuffer
    loop: Loop | undefined
    gain: GainNode
    copy: Copy
    source: AudioBufferSourceNode
    timer?: ReturnType<typeof setTimeout>
  }
  let playing: Playing | undefined

  const fadeOut = (gone: Playing): void => {
    clearTimeout(gone.timer)
    const now = context.currentTime
    gone.gain.gain.cancelScheduledValues(now)
    gone.gain.gain.setValueAtTime(gone.gain.gain.value, now)
    gone.gain.gain.linearRampToValueAtTime(0, now + MUSIC_OUT)
    gone.source.stop(now + MUSIC_OUT + 0.05)
    gone.source.onended = () => gone.gain.disconnect()
  }

  /** A copy of the track, from `from`, starting at `at`, through a gain of its own so that two can be crossfaded. */
  const copyOf = (track: Playing | { buffer: AudioBuffer; loop: Loop | undefined }, at: number, from: number): { source: AudioBufferSourceNode; gain: GainNode } => {
    const gain = context.createGain()
    gain.connect(out)
    const source = context.createBufferSource()
    source.buffer = track.buffer
    // A loop made to repeat exactly loops on its own, to the sample; a track with no loop starts over at its end.
    if (track.loop && !track.loop.crossfade) {
      source.loop = true
      source.loopStart = track.loop.start
      source.loopEnd = track.loop.end
    } else if (!track.loop) source.loop = true
    source.connect(gain)
    source.start(at, from)
    return { source, gain }
  }

  /** Schedules the next copy of a loop that is crossfaded, a little before it is due, and so on for as long as it plays. */
  const plan = (now: Playing): void => {
    const loop = now.loop
    if (!loop?.crossfade) return
    const next = handover(now.copy, loop)
    now.timer = setTimeout(
      () => {
        if (playing !== now) return
        const at = Math.max(next.at, context.currentTime + 0.02)
        const { source, gain } = copyOf(now, at, next.from)
        gain.gain.setValueAtTime(0, at)
        gain.gain.linearRampToValueAtTime(1, at + next.fade)
        now.gain.gain.setValueAtTime(1, at)
        now.gain.gain.linearRampToValueAtTime(0, at + next.fade)
        const before = now.source
        before.stop(at + next.fade + 0.05)
        const beforeGain = now.gain
        before.onended = () => beforeGain.disconnect()
        playing = { ...now, gain, source, copy: { at, from: next.from } }
        plan(playing)
      },
      Math.max(0, (next.at - context.currentTime - LOOKAHEAD) * 1000),
    )
  }

  /** A track kept only a little past its loop's end: a theme of Showdown's runs on for 40 seconds, which need not be held decoded. */
  const trimmed = (buffer: AudioBuffer, loop: Loop | undefined): AudioBuffer => {
    const keep = loop ? Math.ceil((loop.end + PAST_THE_LOOP) * buffer.sampleRate) : buffer.length
    if (keep >= buffer.length) return buffer
    const short = context.createBuffer(buffer.numberOfChannels, keep, buffer.sampleRate)
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) short.copyToChannel(buffer.getChannelData(channel).subarray(0, keep), channel)
    return short
  }

  return {
    music: (track) => {
      if (playing) fadeOut(playing)
      playing = undefined
      if (!track) return
      const at = context.currentTime + 0.02
      const from = track.from ?? 0
      const buffer = trimmed(track.buffer, track.loop)
      const { source, gain } = copyOf({ buffer, loop: track.loop }, at, from)
      gain.gain.setValueAtTime(0, at)
      gain.gain.linearRampToValueAtTime(1, at + MUSIC_IN)
      playing = { buffer, loop: track.loop, gain, source, copy: { at, from } }
      plan(playing)
    },
    musicAt: () => (playing ? standing(playing.copy, context.currentTime, playing.buffer.duration, playing.loop) : undefined),
  }
}

/** The title's rain and thunder, made as an 8-bit console makes noise: random levels each held a few samples, which gives its grain. */
function weather(context: AudioContext, out: GainNode): Pick<AudioOut, 'rain' | 'thunder'> {
  const noise = (seconds: number, hold: number): AudioBuffer => {
    const buffer = context.createBuffer(1, Math.round(seconds * context.sampleRate), context.sampleRate)
    const samples = buffer.getChannelData(0)
    let level = 0
    for (let i = 0; i < samples.length; i++) {
      if (i % hold === 0) level = Math.random() * 2 - 1
      samples[i] = level
    }
    return buffer
  }
  let rain: { source: AudioBufferSourceNode; gain: GainNode } | undefined
  return {
    rain: (falling) => {
      if (falling === (rain !== undefined)) return
      const now = context.currentTime
      if (!falling && rain) {
        const { source, gain } = rain
        gain.gain.setTargetAtTime(0, now, 0.2)
        source.stop(now + 1.5)
        rain = undefined
        return
      }
      const source = context.createBufferSource()
      source.buffer = noise(2, 3)
      source.loop = true
      // A light hiss, without the rumble below or the edge above.
      const high = context.createBiquadFilter()
      high.type = 'highpass'
      high.frequency.value = 900
      const low = context.createBiquadFilter()
      low.type = 'lowpass'
      low.frequency.value = 6000
      const gain = context.createGain()
      gain.gain.setValueAtTime(0, now)
      gain.gain.setTargetAtTime(RAIN_LEVEL, now, 0.5)
      source.connect(high).connect(low).connect(gain).connect(out)
      source.start()
      rain = { source, gain }
    },
    thunder: () => {
      const now = context.currentTime
      // A crack, then the rumble: coarse noise, low, dying out.
      const source = context.createBufferSource()
      source.buffer = noise(3, 24)
      const low = context.createBiquadFilter()
      low.type = 'lowpass'
      low.frequency.setValueAtTime(2400, now)
      low.frequency.exponentialRampToValueAtTime(180, now + 0.6)
      const gain = context.createGain()
      gain.gain.setValueAtTime(THUNDER_LEVEL, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 2.8)
      source.connect(low).connect(gain).connect(out)
      source.onended = () => gain.disconnect()
      source.start(now)
      source.stop(now + 3)
    },
  }
}
