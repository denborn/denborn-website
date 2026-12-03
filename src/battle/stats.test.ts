/**
 * The sheet's stats must be the battle's stats. The app computes them with
 * src/game-rules/stats.ts; the engine computes its own when a battle starts.
 * This test builds Pokémon at random and requires the two to agree exactly.
 */
import { Battle, Dex, type PokemonSet, toID } from '@pkmn/sim'
import { describe, expect, it } from 'vitest'
import { STAT_IDS, type StatSpread, computeStats } from '../game-rules/stats'

/** A small seeded generator, so that a failure can be reproduced. */
function generator(seed: number): (below: number) => number {
  let state = seed
  return (below) => {
    state = (state * 1103515245 + 12345) % 2147483648
    return state % below
  }
}

// Every species the engine has: the formula is one for all, and the one species whose HP it does not give is among them.
const species = Dex.species.all().filter((entry) => entry.num >= 1 && !entry.forme)
const natures = Dex.natures.all()

type Species = (typeof species)[number]
type Nature = (typeof natures)[number]

/** The stats the engine gives a Pokémon as a battle starts. */
function engineStats(chosen: Species, nature: Nature, level: number, ivs: StatSpread, evs: StatSpread): StatSpread {
  const set: PokemonSet = {
    name: chosen.name,
    species: chosen.name,
    item: '',
    ability: chosen.abilities[0],
    moves: ['splash'],
    nature: nature.name,
    gender: '',
    evs,
    ivs,
    level,
  }
  const battle = new Battle({ formatid: toID('gen9customgame'), seed: '1,2,3,4' })
  battle.setPlayer('p1', { name: 'P1', team: [set] })
  battle.setPlayer('p2', { name: 'P2', team: [set] })
  const pokemon = battle.p1.pokemon[0]
  if (!pokemon) throw new Error('the engine made no Pokémon')
  return { hp: pokemon.maxhp, ...pokemon.storedStats }
}

/** Requires the app's stats for a build to be the engine's. On a mismatch the message names the build, so it can be replayed by hand. */
function expectAgreement(chosen: Species, nature: Nature, level: number, ivs: StatSpread, evs: StatSpread): void {
  const effect = nature.plus && nature.minus ? { plus: nature.plus, minus: nature.minus } : {}
  const ours = computeStats({ baseStats: chosen.baseStats, fixedHp: chosen.maxHP, ivs, evs, level, nature: effect })
  expect(ours, `${chosen.name} L${level} ${nature.name} ${STAT_IDS.map((stat) => `${stat} ${ivs[stat]}/${evs[stat]}`).join(' ')}`).toEqual(engineStats(chosen, nature, level, ivs, evs))
}

describe('stats: the app and the engine agree', () => {
  it('for 300 random Pokémon, at any level, with any points and nature', () => {
    const random = generator(20261114)
    for (let round = 0; round < 300; round++) {
      const chosen = species[random(species.length)]
      const nature = natures[random(natures.length)]
      if (!chosen || !nature) throw new Error('nothing to pick from')
      const level = 1 + random(100)
      const spread = (max: number): StatSpread => ({ hp: random(max + 1), atk: random(max + 1), def: random(max + 1), spa: random(max + 1), spd: random(max + 1), spe: random(max + 1) })
      expectAgreement(chosen, nature, level, spread(31), spread(252))
    }
  })

  it('for every species the engine gives one HP whatever its level and points', () => {
    const fixed = species.filter((entry) => entry.maxHP !== undefined)
    // Were the engine to have none any more, this test would say nothing: it says so instead.
    expect(fixed.length).toBeGreaterThan(0)
    const [nature] = natures
    if (!nature) throw new Error('the engine has no nature')
    for (const chosen of fixed) {
      for (const level of [1, 50, 100]) {
        expectAgreement(chosen, nature, level, { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, { hp: 252, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 })
      }
    }
  })
})
