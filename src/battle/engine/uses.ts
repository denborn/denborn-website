/**
 * What a Pokémon does in a fight that an evolution counts: each use of a move
 * it makes itself (decisions 397 and 398), its own critical hits (decision
 * 428), the recoil it takes and stands through (decision 430).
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

/** The engine's battle actions, whose own steps live on the prototype under the mod's overrides. */
type Actions = Pokemon['battle']['actions']

export const countActionOverrides = {
  /**
   * Engine: BattleActions.getDamage. Changed: a critical hit is counted for the Pokémon that landed it, hit by hit (a
   * move that hits several times may land several), as the engine marks it on the target.
   */
  getDamage(this: Actions, source: Pokemon, target: Pokemon, move: string | number | ActiveMove, suppressMessages?: boolean): number | undefined | null | false {
    const engine = Object.getPrototypeOf(this) as Actions
    const damage = engine.getDamage.call(this, source, target, move, suppressMessages)
    if (typeof move === 'object' && typeof damage === 'number' && target.getMoveHitData(move).crit) {
      const state = stateOf(source)
      state.crits = (state.crits ?? 0) + 1
    }
    return damage
  },

  /**
   * Engine: BattleActions.applyRecoilDamage. Changed: the HP of recoil taken is counted, but for the recoil that makes
   * it fall (decision 430).
   */
  applyRecoilDamage(this: Actions, damageDealt: number, move: ActiveMove, pokemon: Pokemon): number | null {
    const engine = Object.getPrototypeOf(this) as Actions
    const before = pokemon.hp
    const recoil = engine.applyRecoilDamage.call(this, damageDealt, move, pokemon)
    if (pokemon.hp > 0 && before > pokemon.hp) {
      const state = stateOf(pokemon)
      state.recoil = (state.recoil ?? 0) + (before - pokemon.hp)
    }
    return recoil
  },
}
