/**
 * A Lifekeeper's Sacrifice, against the real engine (decisions 613, 632, 638 and 663): a question asked in the middle
 * of a round, which stops there and is played again once answered.
 */
import { describe, expect, it } from 'vitest'
import type { FeatureId } from '../game-rules/class-features'
import { type BattleSnapshot, DenbornBattle, type RoundInput, type SacrificeAnswer } from './denborn-battle'
import { chooser, newBattle, playRound } from './random-play'
import { enemy, eventsOf, move, player, round, roundAsked, seedNumber, start, timeline } from './test-kit'

const YES = () => true
const NO = () => false

/**
 * A Lifekeeper beside an ally at 1 HP, against a fast foe whose Seismic Toss takes 100 HP: the ally falls to the
 * foe's hit before it or the Lifekeeper has acted.
 */
function fight(features: FeatureId[] = ['sacrifice'], keeper: Parameters<typeof player>[3] = {}): DenbornBattle {
  return start(
    [player('keeper', 'Chansey', ['splash'], { features, level: 100, ...keeper }), player('ally', 'Snorlax', ['tackle'], { level: 100, hp: 1 })],
    [enemy('foe', 'Jolteon', ['seismictoss', 'splash'], { level: 100 })],
  )
}
const strikes = { ally: move('tackle', 'foe'), foe: move('seismictoss', 'ally') }
const of = (battle: DenbornBattle, id: string) => battle.combatant(id)
const half = (battle: DenbornBattle): number => Math.floor(of(battle, 'keeper').maxHp / 2)

describe('Sacrifice', () => {
  it('stops the round when an ally drops to 0 HP, asks the Lifekeeper, and leaves the fight as it stood before the round', () => {
    const battle = fight()
    const before = battle.snapshot().state
    const stopped = battle.resolveRound({ actions: { ...strikes, keeper: move('splash') } })

    expect(stopped.ask).toMatchObject({ holder: 'keeper', ally: 'ally', cause: 'downed', cost: half(battle) })
    // What was played up to the question, and how everyone stood when it came.
    expect(timeline(battle, stopped)).toEqual(['move foe seismictoss ally', 'downed ally 3'])
    expect(stopped.paused?.combatants.find((combatant) => combatant.id === 'ally')).toMatchObject({ hp: 0, downed: true })
    // The fight itself is where it was: the round has not been played.
    expect(of(battle, 'ally')).toMatchObject({ hp: 1, downed: false })
    expect(battle.round).toBe(1)
    // As a save would hold it: the same, whatever order its fields come in.
    expect(battle.snapshot().state).toEqual(before)
  })

  it('on YES, brings the ally back with half the Lifekeeper\'s maximum HP, which the Lifekeeper loses; the ally sits out the round', () => {
    const battle = fight()
    const cost = half(battle)
    const result = roundAsked(battle, strikes, YES)

    expect(of(battle, 'ally')).toMatchObject({ hp: Math.min(cost, of(battle, 'ally').maxHp), downed: false, stacks: 0 })
    expect(of(battle, 'keeper').hp).toBe(of(battle, 'keeper').maxHp - cost)
    expect(eventsOf(result, 'feature')).toEqual([{ type: 'feature', id: 'keeper', feature: 'sacrifice', target: 'ally', amount: cost }])
    // The ally does not act in the round it is brought back in (Agony's rule 6); the Lifekeeper still does.
    expect(timeline(battle, result)).toEqual(['move foe seismictoss ally', 'downed ally 3', 'feature keeper sacrifice ally', `revived ally ${Math.min(cost, of(battle, 'ally').maxHp)}`, 'move keeper splash keeper'])
    expect(battle.round).toBe(2)
  })

  it('on NO, leaves the ally down and plays the round on', () => {
    const battle = fight()
    const result = roundAsked(battle, strikes, NO)
    expect(of(battle, 'ally')).toMatchObject({ hp: 0, downed: true, stacks: 3 })
    expect(of(battle, 'keeper').hp).toBe(of(battle, 'keeper').maxHp)
    expect(eventsOf(result, 'feature')).toEqual([])
    expect(result.asks).toHaveLength(1)
  })

  it('hands out each line of the round once, whatever the questions', () => {
    const straight = fight([])
    const told = round(straight, strikes)
    // The same round with a Lifekeeper that says no: the same lines, in two parts.
    const asked = roundAsked(fight(), strikes, NO)
    expect(asked.log).toEqual(told.log)
  })

  it('downs a Lifekeeper that has exactly half its HP, with its 3 stacks, and does not ask one that has less', () => {
    const probe = fight()
    const cost = half(probe)
    const exact = fight(['sacrifice'], { hp: cost })
    roundAsked(exact, strikes, YES)
    expect(of(exact, 'keeper')).toMatchObject({ hp: 0, downed: true, stacks: 3 })
    expect(of(exact, 'ally')).toMatchObject({ downed: false })

    const short = fight(['sacrifice'], { hp: cost - 1 })
    expect(roundAsked(short, strikes, YES).asks).toEqual([])
    expect(of(short, 'ally').downed).toBe(true)
  })

  it('asks again when the ally\'s Agony reaches 0 stacks, and brings it back from there too', () => {
    const battle = fight()
    roundAsked(battle, strikes, NO)
    // Round after round the ally loses a stack at its turn; the foe waits.
    const quiet = { foe: move('splash') }
    let asks = roundAsked(battle, quiet, NO).asks
    while (asks.length === 0 && of(battle, 'ally').stacks > 1) asks = roundAsked(battle, quiet, NO).asks
    expect(asks).toEqual([])
    expect(of(battle, 'ally').stacks).toBe(1)

    const last = roundAsked(battle, quiet, YES)
    expect(last.asks).toMatchObject([{ holder: 'keeper', ally: 'ally', cause: 'died' }])
    expect(of(battle, 'ally')).toMatchObject({ downed: false, dead: false })
    expect(of(battle, 'ally').hp).toBeGreaterThan(0)
  })

  it('has no limit a fight: it is asked each time an ally falls while it has half its HP', () => {
    // A Lifekeeper of 1,000 HP and more would be needed for three: two here, the third finds it under half.
    const battle = start(
      [player('keeper', 'Blissey', ['softboiled'], { features: ['sacrifice'], level: 100 }), player('ally', 'Shedinja', ['splash'], { level: 100 })],
      [enemy('foe', 'Jolteon', ['shadowball'], { level: 100 })],
    )
    const strike = { keeper: move('softboiled'), foe: move('shadowball', 'ally') }
    expect(roundAsked(battle, strike, YES).asks).toHaveLength(1)
    expect(roundAsked(battle, strike, YES).asks).toHaveLength(1)
  })

  it('asks the fastest Lifekeeper first, and the next only if the first says no (decision 663)', () => {
    const two = (): DenbornBattle =>
      start(
        [
          player('slow', 'Chansey', ['splash'], { features: ['sacrifice'], level: 100 }),
          player('fast', 'Jolteon', ['splash'], { features: ['sacrifice'], level: 100 }),
          player('ally', 'Snorlax', ['splash'], { level: 100, hp: 1 }),
        ],
        [enemy('foe', 'Electrode', ['seismictoss'], { level: 100 })],
      )
    const strike = { foe: move('seismictoss', 'ally') }

    const first = roundAsked(two(), strike, YES)
    expect(first.asks.map((ask) => ask.holder)).toEqual(['fast'])

    const refused = two()
    const second = roundAsked(refused, strike, (ask) => ask.holder === 'slow')
    expect(second.asks.map((ask) => ask.holder)).toEqual(['fast', 'slow'])
    expect(of(refused, 'ally').downed).toBe(false)
    expect(of(refused, 'fast').hp).toBe(of(refused, 'fast').maxHp)
  })

  it('is refused answers a round did not ask for', () => {
    const battle = fight()
    const answers: SacrificeAnswer[] = [{ holder: 'keeper', ally: 'ally', accept: true, at: 0 }]
    expect(() => battle.resolveRound({ actions: { ...strikes, keeper: move('splash') }, answers })).toThrow(/not played again as it was told/)
    const plain = fight([])
    expect(() => plain.resolveRound({ actions: { ...strikes, keeper: move('splash') }, answers })).toThrow(/asks no question/)
  })

  it('is kept by a save while it waits: the fight saved at the question is the fight before the round', () => {
    const battle = fight()
    const input: RoundInput = { actions: { ...strikes, keeper: move('splash') } }
    const stopped = battle.resolveRound(input)
    const kept = JSON.parse(JSON.stringify(battle.snapshot())) as BattleSnapshot
    const resumed = DenbornBattle.restore(kept)

    const ask = stopped.ask
    if (!ask) throw new Error('The round did not ask')
    const answers = [{ holder: ask.holder, ally: ask.ally, at: ask.at, accept: true }]
    const there = battle.resolveRound({ ...input, answers })
    const here = resumed.resolveRound({ ...input, answers })
    expect(here.log).toEqual(there.log)
    expect(resumed.combatants()).toEqual(battle.combatants())
  })
})

/** The engine's own log of a whole fight, as a save holds it. */
const logOf = (battle: DenbornBattle): string[] => (battle.snapshot().state as { log: string[] }).log
/** A fight as a save holds it, but for the time of day the engine writes at each round: two plays of one fight differ by that alone. */
const kept = (battle: DenbornBattle): unknown => ({ ...(battle.snapshot().state as object), log: logOf(battle).filter((line) => !line.startsWith('|t:|')) })

/** Every player's Pokémon a Lifekeeper that may sacrifice: the more questions, and several to ask for one fall. */
const EVERYONE = { ace: ['sacrifice'], sage: ['sacrifice'], tank: ['sacrifice'] } as const

describe('a round played again with its answers', () => {
  it('is the round as it was told, line for line, over fights of every kind', () => {
    let questions = 0
    for (let n = 1; n <= 24; n++) {
      // Stopped at each question and played again, the Lifekeeper saying yes one time in two.
      const staged = newBattle(seedNumber(n), EVERYONE)
      const decide = chooser(n * 31)
      const perRound: SacrificeAnswer[][] = []
      const stagedLog = [...staged.opening.log]
      const pickStaged = chooser(n)
      for (let turn = 0; turn < 25 && !staged.ended; turn++) {
        stagedLog.push(
          ...playRound(staged, pickStaged, (input) => {
            const answers: SacrificeAnswer[] = []
            const log: string[] = []
            for (;;) {
              const part = staged.resolveRound({ ...input, answers })
              log.push(...part.log)
              if (!part.ask) break
              answers.push({ holder: part.ask.holder, ally: part.ask.ally, at: part.ask.at, accept: decide(2) === 0 })
            }
            perRound.push(answers)
            questions += answers.length
            return log
          }),
        )
      }

      // The same fight, each round resolved once, never stopped, with every answer it will be asked for.
      const straight = newBattle(seedNumber(n), EVERYONE)
      const pickStraight = chooser(n)
      let at = 0
      for (let turn = 0; turn < 25 && !straight.ended; turn++) {
        playRound(straight, pickStraight, (input) => {
          const result = straight.resolveRound({ ...input, answers: perRound[at++] ?? [] })
          expect(result.ask, `seed ${n}`).toBeUndefined()
          return result.log
        })
      }

      // Where everyone stands, and the whole fight as a save holds it: the engine's own log of every line, its random
      // numbers, everything it keeps.
      expect(staged.combatants(), `seed ${n}`).toEqual(straight.combatants())
      expect(kept(staged), `seed ${n}`).toEqual(kept(straight))
      // And what was handed out part by part has every line of it once: as many as the fight's own log tells.
      expect(stagedLog.filter((line) => line.startsWith('|move|')), `seed ${n}`).toEqual(logOf(straight).filter((line) => line.startsWith('|move|')))
    }
    // The sweep is only worth something if questions were asked.
    expect(questions).toBeGreaterThan(5)
  })
})
