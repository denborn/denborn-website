/**
 * The `denborn` data mod: Gen 9 with the few moves and Abilities whose own
 * code assumes the stock line layout or a bench replaced, and those the owner
 * ruled anew (Sketch, Supreme Overlord; Zero to Hero is in run.ts).
 *
 * Everything else is inherited from Gen 9 untouched.
 */
import type { ActiveMove, Battle, Pokemon } from '@pkmn/sim'
import { MOVES_MAX } from '../../game-rules/moves'
import { isDirectlyOpposite } from '../../game-rules/reach'
import { dynamaxCondition } from './dynamax'
import { RIP, ripCondition } from './features/arcanist'
import { OWN_ENGINE_ITEMS } from './own-items'
import { swapSlots } from './positions'
import { findCombatant, spotOf, stateOf } from './state'

/** The encounter's own weather (decisions 521 and 524), kept on the field as a condition of its own so that a kept fight keeps it. */
export const ENCOUNTER_WEATHER = 'denbornweather'

/** Starts a weather that lasts until something replaces it, as the encounter's does. */
export function holdWeather(battle: Battle, weather: string): void {
  // The place's weather has no Pokémon behind it: the engine then takes the first one standing as its source.
  battle.field.setWeather(weather, 'debug')
  battle.field.weatherState.duration = 0
}

export const modData = {
  Scripts: { inherit: 'gen9', gen: 9 },

  Items: OWN_ENGINE_ITEMS,

  Conditions: {
    // Once a fight, and the giant boss's for the whole of it (decisions 560 and 562).
    dynamax: dynamaxCondition,

    [ENCOUNTER_WEATHER]: {
      name: 'DenbornWeather',
      effectType: 'Condition' as const,
      // After the weathers' own ends of the round: a move's weather that has just ended gives way to the encounter's.
      onFieldResidualOrder: 99,
      onFieldResidual(this: Battle) {
        const weather = this.field.pseudoWeather[ENCOUNTER_WEATHER]?.weather as string | undefined
        if (weather && !this.field.weather) holdWeather(this, weather)
      },
    },

    // A status of Denborn's own, which an Arcanist's Rippling energy gives (decisions 634 and 659).
    [RIP]: ripCondition,
  },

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

    /**
     * Decision 415: Tatsugiri goes into a standing Dondozo beside it on its
     * line, the earlier in line order of two, and stays there until that
     * Dondozo is down. The engine's version takes the first ally of the line
     * whoever it is, as in a double the only ally is beside it.
     */
    commander: {
      inherit: true,
      onUpdate(this: Battle, pokemon: Pokemon) {
        // As the engine's: not between a Pokémon's entry and what its entry sets off.
        if (this.queue.peek()?.choice === 'runSwitch') return
        if (pokemon.baseSpecies.baseSpecies !== 'Tatsugiri') return
        // Its standing allies only: one that fell has lost the volatile it had.
        if (pokemon.getVolatile('commanding')) {
          if (!pokemon.allies().some((ally) => ally.volatiles['commanded']?.source === pokemon)) pokemon.removeVolatile('commanding')
          return
        }
        const dondozo = pokemon
          .allies()
          .filter((ally) => ally.baseSpecies.baseSpecies === 'Dondozo' && !ally.getVolatile('commanded') && pokemon.isAdjacent(ally))
          .sort((a, b) => a.position - b.position)[0]
        if (!dondozo) return
        // As the engine's from here: its action this round is cancelled, and each takes its volatile.
        this.queue.cancelAction(pokemon)
        this.add('-activate', pokemon, 'ability: Commander', `[of] ${dondozo.toString()}`)
        pokemon.addVolatile('commanding')
        dondozo.addVolatile('commanded', pokemon)
      },
    },


    /**
     * Decision 416: at each of its moves, 10% more power for each ally of its
     * line down or dead at that moment, at most five, with the games' message
     * the first time it counts. The engine's version counts as its Pokémon
     * enters, which in Denborn is when nobody has fallen yet.
     */
    supremeoverlord: {
      inherit: true,
      onStart() {},
      onEnd() {},
      onModifyMove(this: Battle, move: ActiveMove, pokemon: Pokemon) {
        const fallen = Math.min(5, pokemon.side.pokemon.filter((ally) => ally !== pokemon && ally.fainted).length)
        this.effectState.fallen = fallen
        if (fallen > 0 && move.category !== 'Status' && !this.effectState.announced) {
          this.add('-activate', pokemon, 'ability: Supreme Overlord')
          this.effectState.announced = true
        }
      },
    },
  },
}
