/**
 * Each use of a move a Pokémon makes itself in a fight, counted (decisions
 * 397 and 398): an evolution may ask for a move used so many times.
 */
import { type ActiveMove, Pokemon } from '@pkmn/sim'
import { stateOf } from './state'

export const useCountOverrides = {
  /**
   * Engine: Pokemon.moveUsed. Changed: the use is counted too. The engine
   * records a move as used once its PP is paid, before it hits or misses, and
   * never for a move another one calls (Metronome, Sleep Talk) or that it
   * copies as another moves (Dancer): those are each a use, and only those.
   */
  moveUsed(this: Pokemon, move: ActiveMove, targetLoc?: number): void {
    Pokemon.prototype.moveUsed.call(this, move, targetLoc)
    const used = stateOf(this).used
    used[move.id] = (used[move.id] ?? 0) + 1
  },
}
