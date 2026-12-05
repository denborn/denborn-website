/**
 * How loud each kind of sound is (decision 442): one control mutes
 * everything, then the music, the effects, the cries and the interface each
 * have a volume from 0 to 10, as the later games set theirs. Choices of the
 * device, kept like the language; sound is on for someone new (decision 440).
 */
import { useSyncExternalStore } from 'react'
import { type DeviceChoice, createDeviceChoice } from '../storage/device-choice'

export const SOUND_KINDS = ['music', 'effects', 'cries', 'interface'] as const
export type SoundKind = (typeof SOUND_KINDS)[number]

export const VOLUMES = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'] as const
export type Volume = (typeof VOLUMES)[number]

export const MUTES = ['heard', 'muted'] as const
export type Mute = (typeof MUTES)[number]

/** A stored volume wins; otherwise the loudest. */
export function pickVolume(stored: string | null): Volume {
  return VOLUMES.find((volume) => volume === stored) ?? '10'
}

/** A stored mute wins; otherwise sound is heard (decision 440). */
export function pickMute(stored: string | null): Mute {
  return MUTES.find((mute) => mute === stored) ?? 'heard'
}

export interface SoundChoices {
  mute: Mute
  volumes: Readonly<Record<SoundKind, Volume>>
}

/** Each step below 10 is this many decibels quieter: the ear hears loudness by ratios, so equal steps sound even. */
const DECIBELS_A_STEP = 3

/** The gain a kind of sound is played at: nothing when muted or at 0, the whole of it at 10. */
export function gainOf(kind: SoundKind, choices: SoundChoices): number {
  const steps = Number(choices.volumes[kind])
  if (choices.mute === 'muted' || steps === 0) return 0
  return 10 ** ((-DECIBELS_A_STEP * (10 - steps)) / 20)
}

/** How many bars the speaker of the status bar shows (decision 461): none, slashed, when the music is not heard; then one, two or three by its volume. */
export type SpeakerBars = 0 | 1 | 2 | 3

export function speakerBars(choices: SoundChoices): SpeakerBars {
  const volume = Number(choices.volumes.music)
  if (choices.mute === 'muted' || volume === 0) return 0
  return volume <= 3 ? 1 : volume <= 6 ? 2 : 3
}

const mute = createDeviceChoice('denborn/sound-mute', pickMute)
const volumes: Record<SoundKind, DeviceChoice<Volume>> = {
  music: createDeviceChoice('denborn/volume-music', pickVolume),
  effects: createDeviceChoice('denborn/volume-effects', pickVolume),
  cries: createDeviceChoice('denborn/volume-cries', pickVolume),
  interface: createDeviceChoice('denborn/volume-interface', pickVolume),
}

const read = (): SoundChoices => ({
  mute: mute.get(),
  volumes: { music: volumes.music.get(), effects: volumes.effects.get(), cries: volumes.cries.get(), interface: volumes.interface.get() },
})

/** Every choice as it stands: a new object at each change, the same one otherwise, as React's store asks. */
let current = read()
const listeners = new Set<() => void>()
for (const choice of [mute, ...Object.values(volumes)]) {
  choice.subscribe(() => {
    current = read()
    for (const listener of listeners) listener()
  })
}

export function setMute(choice: Mute): void {
  mute.set(choice)
}

export function setVolume(kind: SoundKind, volume: Volume): void {
  volumes[kind].set(volume)
}

export function soundChoices(): SoundChoices {
  return current
}

/** Calls `listener` at each change of any of them; returns what stops it. */
export function subscribeSoundChoices(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useSoundChoices(): SoundChoices {
  return useSyncExternalStore(subscribeSoundChoices, soundChoices)
}
