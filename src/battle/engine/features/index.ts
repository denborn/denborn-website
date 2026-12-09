/**
 * The classes' features in a fight (decisions 610 to 665): what each does is
 * in its class's file; when each is called during a round is in
 * `engine/events.ts`, and as a fight starts, here.
 *
 * A Pokémon has its features as plain data (`CombatantSetup.features`). One
 * with none is left as it is by everything here, down to the random numbers
 * the engine draws, and its fight is played as it always was:
 * `src/battle/dormant.test.ts` holds that.
 */
import type { ActiveMove, Battle, Pokemon } from '@pkmn/sim'
import { mysticalBarrier } from './arcanist'
import { prideAndPenance } from './bastion'
import { secondWind } from './fighter'
import { fallenAbove } from './lifekeeper'
import { runsClear } from './warden'
import { stateOf } from '../state'

/** What the features do as a fight starts, once every Pokémon is on its line: the players' line first, each line from its first place. */
export function startFeatures(battle: Battle): void {
  for (const side of battle.sides) {
    for (const pokemon of side.active) {
      secondWind(battle, pokemon)
      // Seen once before anything takes its HP: whether it starts with half of them or more.
      prideAndPenance(battle, pokemon)
    }
  }
}

/**
 * What a Pokémon that falls loses of the features, as it loses its status and its stat changes (Agony's rule 2): the
 * HP it held above its maximum, a Striker's mark on it, what it had of its Natural Adaptation. What is once a fight
 * stays used (decision 662), and a Brawler keeps its row.
 */
export function fallenWithFeatures(pokemon: Pokemon): void {
  const state = stateOf(pokemon)
  fallenAbove(pokemon)
  delete state.opened
  delete state.features?.adapt
}

const NOBODY: ReadonlySet<Pokemon> = new Set()

/**
 * The targets a class's feature keeps a move from, as the move is about to hit them: it has passed what guards them,
 * their immunities and its accuracy. A Warden that ran clear of a screen-removing attack (decision 648); an Arcanist
 * whose Mystical barrier meets a move that deals no damage (decision 660).
 */
export function keptFromMove(battle: Battle, targets: readonly Pokemon[], user: Pokemon, move: ActiveMove): ReadonlySet<Pokemon> {
  let kept: Set<Pokemon> | undefined
  for (const target of targets) {
    if (runsClear(battle, target, move) || mysticalBarrier(battle, target, user, move)) (kept ??= new Set()).add(target)
  }
  return kept ?? NOBODY
}
