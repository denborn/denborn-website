import { use } from 'react'
import { type BattleText, battleTextLoaded, loadBattleText } from './battle-text'

/**
 * The games' battle messages, for a component under a Suspense boundary: it waits there while they load. Once they have come
 * they are given at once: a promise handed to React for the first time would make it wait, even one long settled.
 */
export function useBattleText(): BattleText {
  return battleTextLoaded() ?? use(loadBattleText())
}
