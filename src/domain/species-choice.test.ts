import { describe, expect, it } from 'vitest'
import type { DataPack, SpeciesData } from '../data/types'
import type { ChoiceFilters, SpeciesChoice } from '../shared/schema/species-choice'
import { NO_FILTERS, isHandpicked, speciesChoiceFor, speciesChosen, speciesFiltered, tidyChoice, withHandpicked } from './species-choice'
import { NO_FILTER, speciesShown } from './species-search'
import { testPack } from './test-pack'

const base = testPack.species.sparkmouse
if (!base) throw new Error('The test pack lost its first species')
const stats = (each: number) => ({ hp: each, atk: each, def: each, spa: each, spd: each, spe: each })
const made = (id: string, num: number, part: Partial<SpeciesData>): SpeciesData => ({ ...base, id, num, name: { en: id, fr: id }, ...part })

/** A line of three and a legendary Pokémon of the first generation, a Pokémon of the second and one of the third. */
const pack: DataPack = {
  ...testPack,
  species: {
    pup: made('pup', 1, { types: ['Fire'], baseStats: stats(50), evolutions: [{ to: 'hound', needs: [{ need: 'level', level: 16 }] }] }),
    hound: made('hound', 2, { types: ['Fire'], baseStats: stats(70), earlierStages: ['pup'], evolutions: [{ to: 'cerbere', needs: [{ need: 'item', item: 'stone' }] }] }),
    cerbere: made('cerbere', 3, { types: ['Fire', 'Dark'], baseStats: stats(90), earlierStages: ['hound', 'pup'] }),
    titan: made('titan', 5, { types: ['Dark'], baseStats: stats(110), tags: ['Restricted Legendary'] }),
    mouse: made('mouse', 160, { types: ['Electric'], baseStats: stats(55) }),
    frog: made('frog', 260, { types: ['Water'], baseStats: stats(60) }),
  },
}
const everyone = ['pup', 'hound', 'cerbere', 'titan', 'mouse', 'frog']

const left = (filters: Partial<ChoiceFilters>): string[] => speciesFiltered(pack, { ...NO_FILTERS, ...filters }).map((species) => species.id)
const chosen = (filters: Partial<ChoiceFilters>, handpick?: string[]): string[] => speciesChosen({ filters: { ...NO_FILTERS, ...filters }, ...(handpick ? { handpick } : {}) }, pack)

describe("a campaign's playable Pokémon, from its filters (decision 577)", () => {
  it('are every Pokémon, in Pokédex order, when nothing is set', () => {
    expect(left({})).toEqual(everyone)
  })

  it('are those of the generations kept, several adding up', () => {
    expect(left({ generations: [2] })).toEqual(['mouse'])
    expect(left({ generations: [1, 3] })).toEqual(['pup', 'hound', 'cerbere', 'titan', 'frog'])
  })

  it('are those of any of the types kept, whichever of a Pokémon’s two it is', () => {
    expect(left({ types: ['dark'] })).toEqual(['cerbere', 'titan'])
    expect(left({ types: ['dark', 'water'] })).toEqual(['cerbere', 'titan', 'frog'])
  })

  it('are narrowed by every filter set at once', () => {
    expect(left({ generations: [1], stage: 'final', legendary: 'without' })).toEqual(['cerbere'])
    expect(left({ statTotal: { side: 'atMost', total: 360 }, types: ['fire', 'electric'] })).toEqual(['pup', 'mouse'])
  })

  it('judge a stage, a legendary Pokémon and a stat total as the list of species does', () => {
    const cases: Partial<ChoiceFilters>[] = [{ stage: 'first' }, { stage: 'final' }, { legendary: 'only' }, { legendary: 'without' }, { statTotal: { side: 'atLeast', total: 420 } }, { statTotal: { side: 'atMost', total: 420 } }]
    for (const filters of cases) {
      expect(left(filters)).toEqual(speciesShown(pack, { ...NO_FILTER, ...filters }, 'en').map((species) => species.id))
    }
  })
})

describe('a handpick among what the filters leave', () => {
  it('keeps only the Pokémon picked, in Pokédex order', () => {
    expect(chosen({}, ['frog', 'pup'])).toEqual(['pup', 'frog'])
  })

  it('never brings in a Pokémon the filters leave out', () => {
    expect(chosen({ generations: [1] }, ['pup', 'frog'])).toEqual(['pup'])
  })

  it('may leave nobody', () => {
    expect(chosen({}, [])).toEqual([])
  })
})

describe('picking by hand, one Pokémon at a time', () => {
  const firstGeneration: SpeciesChoice = { filters: { ...NO_FILTERS, generations: [1] } }

  it('keeps every Pokémon the filters leave until one is let go', () => {
    expect(isHandpicked(firstGeneration, 'pup')).toBe(true)
    expect(isHandpicked({ ...firstGeneration, handpick: ['titan'] }, 'pup')).toBe(false)
    expect(isHandpicked({ ...firstGeneration, handpick: ['titan'] }, 'titan')).toBe(true)
  })

  it('makes the handpick of every other one the filters leave when the first is let go', () => {
    const without = withHandpicked(firstGeneration, 'hound', false, pack)
    expect(without.handpick).toEqual(['pup', 'cerbere', 'titan'])
    expect(speciesChosen(without, pack)).toEqual(['pup', 'cerbere', 'titan'])
  })

  it('takes one back, and letting go or taking back twice changes nothing more', () => {
    const three: SpeciesChoice = { ...firstGeneration, handpick: ['pup', 'titan'] }
    expect(speciesChosen(withHandpicked(three, 'cerbere', true, pack), pack)).toEqual(['pup', 'cerbere', 'titan'])
    expect(withHandpicked(withHandpicked(three, 'cerbere', true, pack), 'cerbere', true, pack)).toEqual(withHandpicked(three, 'cerbere', true, pack))
    expect(withHandpicked(withHandpicked(three, 'pup', false, pack), 'pup', false, pack).handpick).toEqual(['titan'])
  })

  it('leaves the filters as they are', () => {
    expect(withHandpicked(firstGeneration, 'pup', false, pack).filters).toEqual(firstGeneration.filters)
  })
})

describe('a choice as it is kept', () => {
  const untidy: SpeciesChoice = { filters: { ...NO_FILTERS, generations: [3, 1, 3], types: ['water', 'fire', 'water'] }, handpick: ['frog', 'mouse', 'pup', 'frog'] }

  it('has its generations and types once each, in order, and its handpick held to what the filters leave', () => {
    expect(tidyChoice(untidy, pack)).toEqual({ filters: { ...NO_FILTERS, generations: [1, 3], types: ['fire', 'water'] }, handpick: ['pup', 'frog'] })
  })

  it('gives the same Pokémon as before, and tidied again is the same', () => {
    const tidy = tidyChoice(untidy, pack)
    expect(speciesChosen(tidy, pack)).toEqual(speciesChosen(untidy, pack))
    expect(tidyChoice(tidy, pack)).toEqual(tidy)
  })

  it('has no handpick when every Pokémon the filters leave was picked', () => {
    expect(tidyChoice({ filters: { ...NO_FILTERS, generations: [2, 3] }, handpick: ['frog', 'mouse'] }, pack)).toEqual({ filters: { ...NO_FILTERS, generations: [2, 3] } })
  })

  it('is whole generations and no handpick when the Pokémon picked are every one the filters leave of some generations', () => {
    expect(tidyChoice({ filters: NO_FILTERS, handpick: ['pup', 'hound', 'cerbere', 'titan'] }, pack)).toEqual({ filters: { ...NO_FILTERS, generations: [1] } })
    expect(tidyChoice({ filters: { ...NO_FILTERS, generations: [1, 2, 3] }, handpick: ['frog', 'pup', 'hound', 'cerbere', 'titan'] }, pack)).toEqual({ filters: { ...NO_FILTERS, generations: [1, 3] } })
    // Every Fire Pokémon of the first generation, of the Fire and Electric ones: the other filters stay.
    expect(tidyChoice({ filters: { ...NO_FILTERS, types: ['fire', 'electric'] }, handpick: ['pup', 'hound', 'cerbere'] }, pack)).toEqual({ filters: { ...NO_FILTERS, generations: [1], types: ['electric', 'fire'] } })
  })

  it('keeps a handpick that leaves out a Pokémon of a generation it has one of, and a handpick of nobody', () => {
    expect(tidyChoice({ filters: NO_FILTERS, handpick: ['pup', 'titan'] }, pack)).toEqual({ filters: NO_FILTERS, handpick: ['pup', 'titan'] })
    expect(tidyChoice({ filters: NO_FILTERS, handpick: [] }, pack)).toEqual({ filters: NO_FILTERS, handpick: [] })
  })
})

describe('the choice an editor opens on', () => {
  const opened = (species: string[], memory?: SpeciesChoice): string[] => speciesChosen(speciesChoiceFor(species, memory, pack), pack)

  it('is the one remembered when it still gives the species the rules have', () => {
    const memory: SpeciesChoice = { filters: { ...NO_FILTERS, generations: [1], legendary: 'without' }, handpick: ['pup', 'cerbere'] }
    expect(speciesChoiceFor(['pup', 'cerbere'], memory, pack)).toEqual(memory)
  })

  it('for a campaign made when the game data had one generation, is that generation: more generations can then be chosen', () => {
    const opened = speciesChoiceFor(['pup', 'hound', 'cerbere', 'titan'], undefined, pack)
    expect(opened).toEqual({ filters: { ...NO_FILTERS, generations: [1] } })
    expect(speciesChosen({ ...opened, filters: { ...opened.filters, generations: [1, 2, 3] } }, pack)).toEqual(everyone)
  })

  it('reads a handpick of whole generations remembered under more generations as those generations', () => {
    // Kept so by the editor before decision 602: every generation chosen, and still the first one's Pokémon alone.
    const memory: SpeciesChoice = { filters: { ...NO_FILTERS, generations: [1, 2, 3] }, handpick: ['pup', 'hound', 'cerbere', 'titan'] }
    expect(speciesChoiceFor(['pup', 'hound', 'cerbere', 'titan'], memory, pack)).toEqual({ filters: { ...NO_FILTERS, generations: [1] } })
  })

  it('for a campaign made before choices were remembered, is those species handpicked with no filter', () => {
    expect(speciesChoiceFor(['titan', 'pup'], undefined, pack)).toEqual({ filters: NO_FILTERS, handpick: ['pup', 'titan'] })
  })

  it('for a campaign of every species, is no filter and no handpick', () => {
    expect(speciesChoiceFor(everyone, undefined, pack)).toEqual({ filters: NO_FILTERS })
  })

  it('keeps the filters remembered when they still leave every species of the rules', () => {
    const memory: SpeciesChoice = { filters: { ...NO_FILTERS, generations: [1] } }
    // The rules have fewer Pokémon than the filters leave now: the game data gained one since.
    expect(speciesChoiceFor(['pup', 'hound', 'cerbere'], memory, pack)).toEqual({ filters: { ...NO_FILTERS, generations: [1] }, handpick: ['pup', 'hound', 'cerbere'] })
  })

  it('drops the filters remembered when they leave out a species of the rules', () => {
    const memory: SpeciesChoice = { filters: { ...NO_FILTERS, generations: [2] } }
    expect(speciesChoiceFor(['pup', 'mouse'], memory, pack)).toEqual({ filters: NO_FILTERS, handpick: ['pup', 'mouse'] })
  })

  it('always gives exactly the species of the rules that the game data has, whatever was remembered', () => {
    const memories: (SpeciesChoice | undefined)[] = [undefined, { filters: NO_FILTERS }, { filters: { ...NO_FILTERS, types: ['fire'] } }, { filters: { ...NO_FILTERS, stage: 'final' }, handpick: ['titan'] }, { filters: NO_FILTERS, handpick: [] }]
    const lists = [everyone, ['frog', 'pup'], ['cerbere'], ['pup', 'gone', 'titan'], []]
    for (const memory of memories) {
      for (const species of lists) {
        expect(opened(species, memory)).toEqual(everyone.filter((id) => species.includes(id)))
      }
    }
  })
})
