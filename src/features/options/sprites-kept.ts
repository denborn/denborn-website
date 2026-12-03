/**
 * Which battle sprites the device keeps for offline use (decision 385): those
 * of what it plays, or every one of the game data, which is many files and
 * megabytes. A choice of the device, kept like the language.
 */
import { useSyncExternalStore } from 'react'
import { createDeviceChoice } from '../../storage/device-choice'

export const SPRITES_KEPT = ['played', 'all'] as const
export type SpritesKept = (typeof SPRITES_KEPT)[number]

/** A stored choice wins; otherwise those of what the device plays. */
export function pickSpritesKept(stored: string | null): SpritesKept {
  return SPRITES_KEPT.find((kept) => kept === stored) ?? 'played'
}

const choice = createDeviceChoice('denborn/sprites-kept', pickSpritesKept)

export function setSpritesKept(kept: SpritesKept): void {
  choice.set(kept)
}

export function useSpritesKept(): SpritesKept {
  return useSyncExternalStore(choice.subscribe, choice.get)
}
