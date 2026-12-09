/**
 * Fights of random, legal choices, for the engine tests that play many of
 * them: a fight saved and resumed, a fight that must not change. Not part of
 * the app.
 *
 * The choices come from a generator of the test's own, apart from the
 * battle's random numbers: the same two seeds always give the same fight.
 */
import type { BagEffect } from '../game-rules/bag-effects'
import type { FeatureId } from '../game-rules/class-features'
import { type BattleSnapshot, DenbornBattle, type MoveChoice, type RoundAction, type RoundInput } from './denborn-battle'
import { bag, enemy, player, start } from './test-kit'

/** A small generator for the test's own choices, separate from the battle's random numbers. */
export function chooser(seed: number) {
  let state = seed >>> 0
  return (n: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return Math.floor((state / 4294967296) * n)
  }
}

const ITEMS: BagEffect[] = [{ heal: 30 }, { revive: 'half' }, { cure: 'all' }, { boost: { stat: 'atk', stages: 2 } }]

export function newBattle(seed: string, features: Readonly<Record<string, readonly FeatureId[]>> = {}): DenbornBattle {
  const having = (id: string) => (features[id] ? { features: features[id] } : {})
  return start(
    [
      player('ace', 'Dragonite', ['outrage', 'thunderwave', 'raindance', 'roost', 'extremespeed'], having('ace')),
      player('sage', 'Alakazam', ['psychic', 'futuresight', 'reflect', 'disable', 'trickroom'], having('sage')),
      player('tank', 'Snorlax', ['bodyslam', 'rest', 'earthquake', 'yawn', 'protect'], having('tank')),
    ],
    [
      enemy('boss', 'Gyarados', ['waterfall', 'thrash', 'surf', 'bounce', 'taunt'], { level: 60, agony: true }),
      enemy('imp', 'Gengar', ['shadowball', 'hypnosis', 'willowisp', 'sludgebomb', 'confuseray']),
    ],
    { seed },
  )
}

function pickMove(battle: DenbornBattle, id: string, pick: (n: number) => number): MoveChoice | null {
  // A move that needs a target cannot be locked while nobody is in its reach.
  const usable = battle.request(id).moves.filter((option) => !option.disabled && (!option.needsTarget || option.targets.length > 0))
  const option = usable[pick(usable.length)]
  if (!option || option.id === 'struggle') return null
  const target = option.targets[pick(Math.max(option.targets.length, 1))]
  return target === undefined ? { move: option.id } : { move: option.id, target }
}

/** One round of legal, varied choices: moves, Bag uses, Struggle, an extra boss move, Run and Switch. */
export function playRound(
  battle: DenbornBattle,
  pick: (n: number) => number,
  /** How the round is resolved once its choices are made: at once, unless the test has its own way (a round that asks questions). */
  resolve: (input: RoundInput) => string[] = (input) => battle.resolveRound(input).log,
): string[] {
  const everyone = battle.combatants()
  const standing = (side: string) => everyone.filter((c) => c.side === side && !c.downed && !c.dead)

  const [first, second] = standing('players')
  if (first && second && pick(4) === 0) battle.exchangeSpeed(first.id, second.id)
  if (first && second && pick(5) === 0) battle.run(first.id, second.position)

  const actions: Record<string, RoundAction> = {}
  const extraMoves: Record<string, MoveChoice[]> = {}
  for (const combatant of everyone) {
    const request = battle.request(combatant.id)
    if (!request.canAct || request.forced) continue
    const roll = pick(8)
    const choice = roll > 1 ? pickMove(battle, combatant.id, pick) : null
    if (choice) {
      actions[combatant.id] = { type: 'move', ...choice }
    } else if (roll === 0) {
      const allies = everyone.filter((other) => other.side === combatant.side && !other.dead)
      const target = allies[pick(allies.length)] ?? combatant
      actions[combatant.id] = bag('item', target.id, ITEMS[pick(ITEMS.length)] ?? { heal: 30 })
    } else {
      actions[combatant.id] = { type: 'struggle' }
    }
    if (combatant.id === 'boss' && pick(3) === 0) {
      const again = pickMove(battle, 'boss', pick)
      if (again) extraMoves.boss = [again]
    }
  }
  return resolve({ actions, extraMoves })
}

export function play(seed: string, choiceSeed: number, interrupt: boolean) {
  let battle = newBattle(seed)
  const pick = chooser(choiceSeed)
  const log = [...battle.opening.log]
  let largest = 0
  const over = (current: DenbornBattle) => current.ended
  for (let n = 0; n < 25 && !over(battle); n++) {
    log.push(...playRound(battle, pick))
    if (interrupt && !over(battle)) {
      // Through text, as a save file or the browser's storage would hold it.
      const text = JSON.stringify(battle.snapshot())
      largest = Math.max(largest, text.length)
      battle = DenbornBattle.restore(JSON.parse(text) as BattleSnapshot)
    }
  }
  return { log, final: battle.combatants(), outcome: battle.outcome, rounds: battle.round, largest }
}
