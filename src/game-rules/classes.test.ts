import { describe, expect, it } from 'vitest'
import { FEATURE_LEVELS, REPLACES, TRAINING_SEASON_POINTS, TRAINING_SEASON_TV, enragedAttack } from './class-features'
import { PUNCH_MOVES } from './class-lists'
import { CLASSES, CLASS_IDS, type ClassId, type Learner, baseStatsWith, classItems, classesOpenTo, featuresAt, featuresOf, marksHeld, trainingSeasonOf, unlocks } from './classes'

/** A Pokémon with nothing a class asks for. */
const plain: Learner = { learnset: [{ move: 'tackle' }], abilities: ['zap'] }

/** The classes that ask for a mark, and those open to every Pokémon. */
const marked = CLASS_IDS.filter((id) => CLASSES[id].marks)
const open = CLASS_IDS.filter((id) => !CLASSES[id].marks)

const firstMove = (id: ClassId): string => CLASSES[id].marks?.moves[0] ?? ''

describe('what opens a class', () => {
  it('is one of its moves anywhere in the learnset, however it is learned', () => {
    for (const id of marked) {
      const learner: Learner = { learnset: [{ move: 'tackle' }, { move: firstMove(id) }], abilities: [] }
      expect(unlocks(learner, id), id).toBe(true)
      expect(marksHeld(learner, id), id).toEqual({ moves: [firstMove(id)], abilities: [] })
    }
  })

  it('is one of its Abilities, among those the species can have', () => {
    for (const id of marked) {
      const ability = CLASSES[id].marks?.abilities[0]
      if (ability === undefined) continue
      const learner: Learner = { learnset: [{ move: 'tackle' }], abilities: ['zap', ability] }
      expect(unlocks(learner, id), id).toBe(true)
      expect(marksHeld(learner, id), id).toEqual({ moves: [], abilities: [ability] })
    }
  })

  it('is nothing else: a Pokémon with no mark of a class does not open it', () => {
    for (const id of marked) {
      expect(unlocks(plain, id), id).toBe(false)
      expect(marksHeld(plain, id), id).toEqual({ moves: [], abilities: [] })
    }
  })

  it('is not a move the class itself opens, unless that move is also a mark', () => {
    for (const id of marked) {
      const opensOnly = CLASSES[id].opens.filter((move) => !CLASSES[id].marks?.moves.includes(move))
      // What a class opens is for those who already have it: knowing nothing but that would open it to everyone.
      expect(unlocks({ learnset: opensOnly.map((move) => ({ move })), abilities: [] }, id), id).toBe(false)
    }
  })

  it('is no mark at all for the classes open to every Pokémon', () => {
    for (const id of open) expect(unlocks(plain, id), id).toBe(true)
  })
})

describe('the classes a Pokémon may take', () => {
  it('are those it opens among the ones the campaign has on, in the campaign\'s order', () => {
    const [first, second] = marked
    if (first === undefined || second === undefined) throw new Error('the tests need two classes with marks')
    const learner: Learner = { learnset: [{ move: firstMove(second) }], abilities: [] }
    const opened = marked.filter((id) => unlocks(learner, id))

    expect(classesOpenTo(learner, [...open, ...marked])).toEqual([...open, ...opened])
    expect(classesOpenTo(learner, [second])).toEqual([second])
    expect(classesOpenTo(plain, marked)).toEqual([])
    expect(classesOpenTo(learner, [])).toEqual([])
  })
})

describe('the features a character has', () => {
  it('are none under the first level, then one more at each level, a character made above a level included', () => {
    for (const id of CLASS_IDS) {
      const [first] = FEATURE_LEVELS
      expect(featuresAt(id, first - 1), id).toEqual([])
      for (const [at, level] of FEATURE_LEVELS.entries()) {
        const reached = CLASSES[id].features.slice(0, at + 1)
        const replaced = reached.map((feature) => REPLACES[feature])
        expect(featuresAt(id, level), `${id} at ${level}`).toEqual(reached.filter((feature) => !replaced.includes(feature)))
        // Nothing comes between two levels.
        expect(featuresAt(id, level + 1 > 100 ? 100 : level + 1), `${id} above ${level}`).toEqual(featuresAt(id, level))
      }
    }
  })

  it('lose the one a "+" takes the place of', () => {
    for (const id of CLASS_IDS) {
      for (const [at, feature] of CLASSES[id].features.entries()) {
        const before = REPLACES[feature]
        if (before === undefined) continue
        const level = FEATURE_LEVELS[at] ?? 100
        expect(featuresAt(id, level - 1), id).toContain(before)
        expect(featuresAt(id, level), id).toContain(feature)
        expect(featuresAt(id, level), id).not.toContain(before)
      }
    }
  })
})

describe('what a class gives a new character', () => {
  it('is the item it suggests holding, once and first, then the rest', () => {
    for (const id of CLASS_IDS) {
      expect(classItems(id), id).toEqual([{ item: CLASSES[id].held, quantity: 1 }, ...CLASSES[id].bag])
    }
  })

  it('is a list of its own: changing it changes no class', () => {
    const [id] = CLASS_IDS
    const before = structuredClone(CLASSES[id].bag)
    const items = classItems(id)
    for (const stack of items) stack.quantity += 1
    expect(CLASSES[id].bag).toEqual(before)
  })
})

describe('what a Pokémon’s class adds to its numbers', () => {
  const withSeason = CLASS_IDS.filter((id) => CLASSES[id].features.includes('trainingseason'))
  const seasonLevel = (id: ClassId): number => FEATURE_LEVELS[CLASSES[id].features.indexOf('trainingseason')] ?? 100
  const base = { hp: 35, atk: 55, def: 40, spa: 50, spd: 50, spe: 90 }

  it('is nothing for a Pokémon without a class: an enemy, or a character made before the classes', () => {
    expect(featuresOf({ level: 100 })).toEqual([])
    expect(trainingSeasonOf({ level: 100 })).toEqual({ tv: 0, points: 0 })
    expect(baseStatsWith(base, { level: 100 }, [...PUNCH_MOVES])).toBe(base)
  })

  it('is its class’s features at its level', () => {
    for (const id of CLASS_IDS) for (const level of FEATURE_LEVELS) expect(featuresOf({ level, class: id }), id).toEqual(featuresAt(id, level))
  })

  it('is Training season’s TV and roleplay points, once, from the level the feature comes at to the last (decisions 656 and 663)', () => {
    expect(withSeason.length).toBeGreaterThan(0)
    for (const id of withSeason) {
      expect(trainingSeasonOf({ level: seasonLevel(id) - 1, class: id }), id).toEqual({ tv: 0, points: 0 })
      for (const level of [seasonLevel(id), 50, 100]) expect(trainingSeasonOf({ level, class: id }), id).toEqual({ tv: TRAINING_SEASON_TV, points: TRAINING_SEASON_POINTS })
    }
    for (const id of CLASS_IDS.filter((other) => !withSeason.includes(other))) expect(trainingSeasonOf({ level: 100, class: id }), id).toEqual({ tv: 0, points: 0 })
  })

  it('is Enraged’s Attack for each punch move it knows, its other base stats as they are (decision 653)', () => {
    const [first, second] = PUNCH_MOVES
    const brawler = { level: 100, class: 'brawler' as const }
    expect(baseStatsWith(base, brawler, ['tackle'])).toBe(base)
    expect(baseStatsWith(base, brawler, [first, 'tackle'])).toEqual({ ...base, atk: base.atk + enragedAttack([first]) })
    expect(baseStatsWith(base, brawler, [first, second])).toEqual({ ...base, atk: base.atk + enragedAttack([first, second]) })
    // Not before the feature's level, nor for another class.
    expect(baseStatsWith(base, { level: FEATURE_LEVELS[0], class: 'brawler' }, [first])).toBe(base)
    expect(baseStatsWith(base, { level: 100, class: 'fighter' }, [first])).toBe(base)
  })
})
