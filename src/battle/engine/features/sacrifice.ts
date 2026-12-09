/**
 * A Lifekeeper's Sacrifice (decisions 613, 632, 638 and 663): when an ally drops to 0 HP, or its Agony reaches 0
 * stacks, a Lifekeeper with half its HP or more may give half its maximum HP to bring it back with as many.
 *
 * It is a question, asked in the middle of a round: the engine cannot wait for an answer, so the round stops there
 * (`SacrificeQuestion`), and is played again from its start once the answer is known (`DenbornBattle.resolveRound`).
 * Played again with the same answers, a round is the same line for line: its random numbers are the fight's own.
 */
import type { Battle, Pokemon } from '@pkmn/sim'
import type { SacrificeAsk } from '../../contract'
import { revive } from '../agony'
import { findCombatant, stateOf } from '../state'
import { SacrificeQuestion, askedOf } from './questions'
import { hasFeature, tell } from './state'

/** Half a Lifekeeper's maximum HP, rounded down, of the maximum it has when not Dynamaxed: what Sacrifice costs and gives. */
const costOf = (holder: Pokemon): number => Math.max(1, Math.floor(holder.baseMaxhp / 2))

/** The Lifekeepers that may sacrifice for an ally, the fastest first, then by their place on the line (decision 663). */
function lifekeepersFor(ally: Pokemon): Pokemon[] {
  return ally.side.active
    .filter((pokemon) => pokemon !== ally && hasFeature(pokemon, 'sacrifice') && pokemon.hp >= costOf(pokemon))
    .sort((one, other) => other.speed - one.speed || one.position - other.position)
}

/**
 * Once an action is over: for each Pokémon it felled, the Lifekeepers that may sacrifice for it are asked in turn, and
 * the first YES brings it back; the others are not asked (decision 663). The ally comes back first, with the HP given,
 * and sits out the round as anyone brought back in the middle of one (Agony's rule 6); then the Lifekeeper pays, which
 * may bring it to 0 HP, and its own fall is then another's to answer.
 */
export function settleSacrifices(battle: Battle): void {
  const asked = askedOf(battle)
  if (!asked) return
  for (let fallen = asked.fallen.shift(); fallen; fallen = asked.fallen.shift()) {
    const ally = findCombatant(battle, fallen.id)
    if (!ally?.fainted) continue
    for (const holder of lifekeepersFor(ally)) {
      const ask: SacrificeAsk = { holder: stateOf(holder).id, ally: fallen.id, cause: fallen.cause, cost: costOf(holder), at: battle.log.length - asked.logStart }
      const answer = asked.answers[asked.used]
      if (!answer) throw new SacrificeQuestion(ask)
      if (answer.holder !== ask.holder || answer.ally !== ask.ally || answer.at !== ask.at) {
        throw new Error(`The round is not played again as it was told: ${ask.holder} is asked about ${ask.ally} at ${ask.at}, and the answer is ${answer.holder}'s about ${answer.ally} at ${answer.at}`)
      }
      asked.used += 1
      if (!answer.accept) continue
      tell(battle, holder, 'sacrifice', { target: ally, amount: ask.cost })
      revive(battle, ally, ask.cost)
      battle.directDamage(ask.cost, holder, holder)
      battle.resolveFaints()
      break
    }
  }
}
