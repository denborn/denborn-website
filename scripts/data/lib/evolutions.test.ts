import { describe, expect, it } from 'vitest'
import type { EvolutionNeed } from '../../../src/data/types.ts'
import { type EvolutionRecord, type EvolutionRuling, type NeedCheck, engineWords, mapEvolutions, needProblems } from './evolutions.ts'

/** A made-up record of "pup" evolving into the Pokémon named. */
const record = (to: string, part: Partial<EvolutionRecord> = {}): EvolutionRecord => ({ from: 'pup', to, fromName: 'Pup', toName: to, ...part })
const ruling = (of: EvolutionRecord, needs: EvolutionRuling['needs']): EvolutionRuling => ({ decision: 1, engine: engineWords(of), needs })
const needsOf = (records: EvolutionRecord[], rulings: Record<string, EvolutionRuling> = {}) => {
  const { bySource, problems } = mapEvolutions(records, rulings)
  return { needs: Object.fromEntries((bySource.get('pup') ?? []).map((evolution) => [evolution.to, evolution.needs])), problems }
}

describe('how a Pokémon evolves, by the general rules', () => {
  it('is by its level, by an item spent, or by a move known', () => {
    expect(
      needsOf([
        record('hound', { evoLevel: 16 }),
        record('flamehound', { evoType: 'useItem', evoItem: 'Fire Stone' }),
        record('clawhound', { evoType: 'levelHold', evoItem: 'Razor Claw' }),
        record('rollhound', { evoType: 'levelMove', evoMove: 'Double Hit' }),
      ]),
    ).toEqual({
      needs: {
        hound: [{ need: 'level', level: 16 }],
        flamehound: [{ need: 'item', item: 'firestone' }],
        clawhound: [{ need: 'item', item: 'razorclaw' }],
        rollhound: [{ need: 'move', move: 'doublehit' }],
      },
      problems: [],
    })
  })

  it('spends the Linking Cord for a trade, the item alone for a trade that holds one, and the Soothe Bell for friendship', () => {
    expect(needsOf([record('a', { evoType: 'trade' }), record('b', { evoType: 'trade', evoItem: 'Metal Coat' }), record('c', { evoType: 'levelFriendship' })]).needs).toEqual({
      a: [{ need: 'item', item: 'linkingcord' }],
      b: [{ need: 'item', item: 'metalcoat' }],
      c: [{ need: 'item', item: 'soothebell' }],
    })
  })

  it('asks nothing for a time of day', () => {
    expect(needsOf([record('nighthound', { evoType: 'levelHold', evoItem: 'Razor Fang', evoCondition: 'at night' }), record('dayhound', { evoLevel: 30, evoCondition: 'during the day' })])).toEqual({
      needs: { nighthound: [{ need: 'item', item: 'razorfang' }], dayhound: [{ need: 'level', level: 30 }] },
      problems: [],
    })
  })
})

describe('an evolution the general rules do not cover', () => {
  const conditional = record('fieldhound', { evoType: 'levelExtra', evoCondition: 'near a special field' })

  it('stops the build until a ruling answers it, and is then as the ruling says', () => {
    const unruled = needsOf([conditional])
    expect(unruled.needs).toEqual({})
    expect(unruled.problems).toHaveLength(1)
    expect(unruled.problems[0]).toContain('levelExtra: near a special field')
    expect(needsOf([conditional], { fieldhound: ruling(conditional, [{ need: 'item', item: 'thunderstone' }]) })).toEqual({ needs: { fieldhound: [{ need: 'item', item: 'thunderstone' }] }, problems: [] })
  })

  it('is one on any other condition, one of an unknown kind, one at no stated level, and one into a Pokémon with no gender', () => {
    for (const lone of [
      record('stathound', { evoLevel: 20, evoCondition: 'with an Atk stat > its Def stat' }),
      record('oddhound', { evoType: 'other' }),
      record('lost'),
      record('shell', { evoLevel: 20, toGender: 'N' }),
    ]) {
      expect(needsOf([lone]).problems).toHaveLength(1)
    }
    // A Pokémon with no gender evolving into another with none asks for no ruling.
    expect(needsOf([record('orb', { evoLevel: 20, fromGender: 'N', toGender: 'N' })]).problems).toEqual([])
  })

  it('is each of two evolutions that ask for the same: somebody has to say how one is chosen', () => {
    const silk = record('silkhound', { evoLevel: 7 })
    const husk = record('huskhound', { evoLevel: 7 })
    expect(needsOf([silk, husk]).problems).toHaveLength(2)
    expect(needsOf([silk, husk], { silkhound: ruling(silk, [{ need: 'level', level: 7 }]), huskhound: ruling(husk, [{ need: 'level', level: 7 }]) }).problems).toEqual([])
    // Another Pokémon's evolution at the same level is no sibling of these.
    expect(needsOf([silk, { ...husk, from: 'cub', fromName: 'Cub' }]).problems).toEqual([])
    // A form only males take and one only females take are told apart by who evolves.
    expect(needsOf([{ ...silk, toGender: 'F' }, { ...husk, toGender: 'M' }]).problems).toEqual([])
    expect(needsOf([{ ...silk, toGender: 'F' }, husk]).problems).toHaveLength(2)
  })
})

describe('a ruling', () => {
  const plain = record('hound', { evoLevel: 16 })

  it('that the engine no longer agrees with is not applied', () => {
    const before = record('fieldhound', { evoType: 'levelExtra', evoCondition: 'near a special field' })
    const now = { ...before, evoCondition: 'in a cave' }
    const stale = needsOf([now], { fieldhound: ruling(before, [{ need: 'item', item: 'thunderstone' }]) })
    expect(stale.problems).toHaveLength(1)
    expect(stale.problems[0]).toContain('in a cave')
  })

  it('on an evolution the general rules cover, or on none at all, is a problem', () => {
    expect(needsOf([plain], { hound: ruling(plain, [{ need: 'level', level: 1 }]) }).problems).toHaveLength(1)
    expect(needsOf([plain], { nobody: { decision: 1, engine: 'level 5', needs: [] } }).problems).toHaveLength(1)
  })
})

describe('what an evolution asks for, against the game data', () => {
  const check: NeedCheck = {
    name: 'Pup',
    learnset: [{ move: 'bite' }, { move: 'glitter' }],
    moveTypes: { bite: 'Shadow', glitter: 'Sparkle', roar: 'Normal' },
    items: new Set(['stone', 'candyred', 'candyblue']),
    species: new Set(['pup', 'golem']),
    types: new Set(['normal', 'shadow', 'sparkle']),
    abilities: new Set(['calm']),
    natures: new Set(['bold', 'timid']),
  }
  const problems = (need: EvolutionNeed): number => needProblems(need, check).length

  it('is met by what the data has and the Pokémon learns', () => {
    const fine: EvolutionNeed[] = [
      { need: 'level', level: 16 },
      { need: 'stats', attack: 'above' },
      { need: 'item', item: 'stone' },
      { need: 'anyItem', items: ['candyred', 'candyblue'] },
      { need: 'move', move: 'bite' },
      { need: 'moveType', type: 'Sparkle' },
      { need: 'teammate', species: 'golem' },
      { need: 'teammateType', type: 'Shadow' },
      { need: 'money', amount: 999 },
      { need: 'moveUses', move: 'glitter', uses: 20 },
    ]
    expect(fine.map(problems)).toEqual(fine.map(() => 0))
  })

  it('stops the build on an item, a Pokémon or a type the data lacks, on a move it never learns, and on Pokédollars no sheet holds', () => {
    expect(problems({ need: 'item', item: 'rope' })).toBe(1)
    expect(problems({ need: 'anyItem', items: ['candyred', 'rope', 'twine'] })).toBe(2)
    expect(problems({ need: 'anyItem', items: [] })).toBe(1)
    expect(problems({ need: 'move', move: 'roar' })).toBe(1)
    // A type the data has, but no move of it the Pokémon learns: it would never evolve.
    expect(problems({ need: 'moveType', type: 'Normal' })).toBe(1)
    expect(problems({ need: 'moveType', type: 'Ghostly' })).toBe(1)
    expect(problems({ need: 'teammate', species: 'nobody' })).toBe(1)
    expect(problems({ need: 'teammateType', type: 'Ghostly' })).toBe(1)
    expect([0, -5, 1.5, 1_000_000_000].map((amount) => problems({ need: 'money', amount }))).toEqual([1, 1, 1, 1])
    expect(problems({ need: 'moveUses', move: 'roar', uses: 20 })).toBe(1)
    expect([0, 1000, 2.5].map((uses) => problems({ need: 'moveUses', move: 'bite', uses }))).toEqual([1, 1, 1])
  })

  it('knows the Abilities and natures it names, and counts a sheet can reach (decisions 424, 425, 428 to 430)', () => {
    expect(needProblems({ need: 'ability', ability: 'calm', has: true }, check)).toEqual([])
    expect(needProblems({ need: 'ability', ability: 'loud', has: true }, check)).toHaveLength(1)
    expect(needProblems({ need: 'nature', natures: ['bold', 'timid'] }, check)).toEqual([])
    expect(needProblems({ need: 'nature', natures: ['bold', 'brash'] }, check)).toHaveLength(1)
    expect(needProblems({ need: 'nature', natures: [] }, check)).toHaveLength(1)
    expect(needProblems({ need: 'fightCrits', crits: 3 }, check)).toEqual([])
    expect(needProblems({ need: 'hpLost', hp: 49 }, check)).toEqual([])
    expect(needProblems({ need: 'hpLost', hp: 1000 }, check)).toHaveLength(1)
    expect(needProblems({ need: 'recoilTaken', hp: 0 }, check)).toHaveLength(1)
  })
})

describe('evolutions into forms', () => {
  it('evolve into the form of a species, which EVOLVE names beside it', () => {
    const { bySource } = mapEvolutions([record('houndnorth', { toSpecies: 'hound', evoLevel: 16 })], {})
    expect(bySource.get('pup')).toEqual([{ to: 'hound', form: 'houndnorth', needs: [{ need: 'level', level: 16 }] }])
  })

  it('leave alike evolutions into one species for the player to pick (decisions 392 and 426), and others to a ruling', () => {
    const same = [record('hound', { evoLevel: 16 }), record('houndnorth', { toSpecies: 'hound', evoLevel: 16 })]
    expect(needsOf(same).problems).toEqual([])
    expect(needsOf([record('hound', { evoLevel: 16 }), record('wolf', { evoLevel: 16 })]).problems).toHaveLength(2)
  })

  it('take a ruling that adds to the player\'s pick what tells the two apart, but not one that repeats it', () => {
    const day = record('hound', { evoLevel: 25 })
    const night = record('houndnorth', { toSpecies: 'hound', evoLevel: 25 })
    const calm = { need: 'ability', ability: 'calm', has: false } as const
    expect(needsOf([day, night], { hound: ruling(day, [{ need: 'level', level: 25 }, calm]) }).problems).toEqual([])
    expect(needsOf([day, night], { hound: ruling(day, [{ need: 'level', level: 25 }]) }).problems).toHaveLength(1)
  })

  it('move an evolution of a form left out onto the Pokémon a ruling names (decision 424)', () => {
    const dusk = record('hounddusk', { from: 'pupcalm', toSpecies: 'hound', evoLevel: 25, evoCondition: 'from a calm Pup' })
    const { bySource, problems } = mapEvolutions([dusk], { hounddusk: { ...ruling(dusk, [{ need: 'level', level: 25 }]), from: 'pup' } })
    expect(problems).toEqual([])
    expect(bySource.get('pup')).toEqual([{ to: 'hound', form: 'hounddusk', needs: [{ need: 'level', level: 25 }] }])
    expect(bySource.has('pupcalm')).toBe(false)
  })
})
