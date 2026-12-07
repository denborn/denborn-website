/**
 * What a fight needs before it can be shown, fetched while a session is
 * hosted or joined, so that a fight that starts finds it here: the games'
 * battle messages, which every fight needs before its entry ends (decision
 * 527); and on the game master's device the places of the campaign's
 * encounters, the places it plays (decision 531). A player's device fetches a
 * place as its fight starts, under the fight's loading screen.
 */
import { loadBattleText } from '../../data/battle-text'
import type { SceneName } from '../../scene3d/layout'
import { prepareFightScene } from '../../ui/fight-scene'

export function prepareFight(places: readonly SceneName[] = []): void {
  // Not this call's failure to tell: the loader forgets it, and the fight that needs the messages asks again and says what failed.
  loadBattleText().catch(() => undefined)
  for (const place of places) prepareFightScene(place, [])
}
