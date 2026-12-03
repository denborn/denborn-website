/**
 * The `denborn` data mod: Gen 9 with the few moves and Abilities whose own
 * code assumes the stock line layout or a bench replaced, and the one move the
 * owner ruled anew (Sketch).
 *
 * Everything else is inherited from Gen 9 untouched.
 */
import type { Battle, Pokemon } from '@pkmn/sim'
import { MOVES_MAX } from '../../game-rules/moves'
import { isDirectlyOpposite } from '../../game-rules/reach'
import { swapSlots } from './positions'
import { findCombatant, spotOf, stateOf } from './state'

export const modData = {
  Scripts: { inherit: 'gen9', gen: 9 },

  Moves: {
    /**
     * Decisions 48 and 65: the user picks any two standing Pokémon of its own
     * party, itself or not, and they trade places. The engine's version swaps
     * the user with the far end of the line.
     *
     * The pair is chosen when the action is locked. Without one (the move was
     * called by another move, for instance) there is nothing to swap and the
     * move fails.
     */
    allyswitch: {
      inherit: true,
      onHit(this: Battle, pokemon: Pokemon) {
        const pair = stateOf(pokemon).allySwitch.shift()
        const first = pair ? findCombatant(this, pair[0]) : undefined
        const second = pair ? findCombatant(this, pair[1]) : undefined
        const allowed =
          first !== undefined &&
          second !== undefined &&
          first !== second &&
          first.side === pokemon.side &&
          second.side === pokemon.side &&
          !first.fainted &&
          !second.fainted
        if (!allowed) {
          this.add('-fail', pokemon, 'move: Ally Switch')
          this.attrLastMove('[still]')
          return this.NOT_FAIL
        }
        swapSlots(this, first, second, '[from] move: Ally Switch')
        return undefined
      },
    },

    /**
     * Only revival items bring a downed Pokémon back (Agony rule 5). The
     * engine's version also needs a bench to choose from, which Denborn has not.
     */
    revivalblessing: {
      inherit: true,
      onTryHit() {
        return false
      },
    },

    /**
     * Decision 386: Sketch is Denborn's own. The move copied is added to the
     * user's moves and Sketch itself stays. With six moves already, the copy
     * takes the place of the first that is not Sketch: the others move up and
     * the copy goes last. It fails where the engine's does: on a move the
     * user already has, on one that cannot be sketched, for a transformed
     * user. The engine's version puts the copy in Sketch's own place.
     */
    sketch: {
      inherit: true,
      onHit(this: Battle, target: Pokemon, source: Pokemon) {
        const move = target.lastMove
        if (source.transformed || !move || source.moves.includes(move.id)) return false
        if (move.flags.nosketch || move.isZ || move.isMax) return false
        // One slot for both lists, as the engine's own moves are: the PP it spends is the PP its sheet is left with.
        const copy = { move: move.name, id: move.id, pp: move.pp, maxpp: move.pp, target: move.target, disabled: false, used: false }
        if (source.baseMoveSlots.length >= MOVES_MAX) {
          const oldest = source.baseMoveSlots.findIndex((slot) => slot.id !== 'sketch')
          source.baseMoveSlots.splice(oldest, 1)
          source.moveSlots.splice(oldest, 1)
        }
        source.baseMoveSlots.push(copy)
        source.moveSlots.push(copy)
        stateOf(source).sketched.push(move.id)
        this.add('-activate', source, 'move: Sketch', move.name)
        return undefined
      },
    },
  },

  Abilities: {
    /**
     * Decision 47: Ditto copies the foe standing exactly opposite, and does
     * nothing when no foe stands there. The engine's version counts slots from
     * the far end of a line as long as its own.
     */
    imposter: {
      inherit: true,
      onSwitchIn(this: Battle, pokemon: Pokemon) {
        const from = spotOf(pokemon)
        const target = pokemon.side.foes().find((foe) => isDirectlyOpposite(from, spotOf(foe)))
        if (target) pokemon.transformInto(target, this.dex.abilities.get('imposter'))
      },
    },
  },
}
