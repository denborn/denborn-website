/**
 * Whether a fight plays its animations (decisions 443 and 476): Black and
 * White's Battle Scene. Off, no animation of a move, a status, a stat or a
 * weather plays, nor a move's sound; the text and the HP bars tell the round,
 * cries, hits and falls are still heard, and what lasts (a doll, a weather,
 * a terrain) shows standing still. A choice of the device, kept like the text
 * speed. Named apart from the encounter's `battleScene`, its background.
 */
import { useSyncExternalStore } from 'react'
import { createDeviceChoice } from '../../storage/device-choice'

export const BATTLE_ANIMATIONS = ['on', 'off'] as const
export type BattleAnimations = (typeof BATTLE_ANIMATIONS)[number]

/** A stored choice wins; otherwise on. */
export function pickBattleAnimations(stored: string | null): BattleAnimations {
  return BATTLE_ANIMATIONS.find((choice) => choice === stored) ?? 'on'
}

const choice = createDeviceChoice('denborn/battle-animations', pickBattleAnimations)

export function setBattleAnimations(animations: BattleAnimations): void {
  choice.set(animations)
}

export function useBattleAnimations(): BattleAnimations {
  return useSyncExternalStore(choice.subscribe, choice.get)
}
