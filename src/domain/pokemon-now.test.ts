import { describe, expect, it } from 'vitest'
import { expForLevel } from '../game-rules/exp'
import type { CharacterDocument } from '../shared/schema/character'
import { checkCharacter, statsOf } from './character-check'
import { evolved } from './evolution'
import { abilityNow, pokemonNow } from './pokemon-now'
import { formsPack } from './forms-pack'
import { progressPack } from './progress-pack'
import { newcomer, testRules } from './test-pack'

// In the progress pack the cat is split by gender: its females are its female form (decision 409).
const cat = (gender: CharacterDocument['gender'], changes: Partial<CharacterDocument> = {}): CharacterDocument =>
  newcomer({ species: 'sparkcat', gender, ability: 'keen', level: 30, exp: expForLevel(30), moves: [{ id: 'tackle', ppUps: 0, pp: 35 }], ...changes })

describe('the Pokémon a character is, as it is (decision 409)', () => {
  it('is the female form for a female of a species split by gender, played by the form\'s name', () => {
    expect(pokemonNow(progressPack, { species: 'sparkcat', gender: 'F' })).toMatchObject({
      id: 'sparkcat',
      name: { en: 'sparkcat' },
      abilities: ['keen', 'sly', 'charm'],
      hiddenAbility: 'charm',
      baseStats: { hp: 95 },
      engineSpecies: 'sparkcatf',
    })
    expect(pokemonNow(progressPack, { species: 'sparkcat', gender: 'F' })?.learnset.map((entry) => entry.move)).toContain('glitter')
  })

  it('is its species for a male, for a species with no female form, and nothing for a species the data lacks', () => {
    expect(pokemonNow(progressPack, { species: 'sparkcat', gender: 'M' })).toMatchObject({ abilities: ['keen', 'sly', 'trick'], hiddenAbility: 'trick', engineSpecies: 'sparkcat' })
    expect(pokemonNow(progressPack, { species: 'sparkrat', gender: 'F' })).toMatchObject({ id: 'sparkrat', engineSpecies: 'sparkrat' })
    expect(pokemonNow(progressPack, { species: 'nowhere', gender: 'F' })).toBeUndefined()
  })

  it('gives a female its form\'s stats, and lets it have its form\'s Abilities and moves only', () => {
    expect(statsOf(cat('F'), progressPack)?.hp).toBeGreaterThan(statsOf(cat('M'), progressPack)?.hp ?? 0)
    const rules = testRules({ species: ['sparkcat'], startingLevel: 30 })
    const kinds = (character: CharacterDocument) => checkCharacter(character, rules, progressPack).map((problem) => problem.kind)
    expect(kinds(cat('F', { ability: 'charm' }))).not.toContain('ability')
    expect(kinds(cat('F', { ability: 'trick' }))).toContain('ability')
    expect(kinds(cat('M', { ability: 'charm' }))).toContain('ability')
  })

  it('makes a female that evolves into such a species its female form, its Ability keeping its place', () => {
    const kitten = newcomer({ species: 'sparkkitten', gender: 'F', ability: 'hiddenzap', level: 25, exp: expForLevel(25) })
    const grown = evolved(kitten, 'sparkcat', progressPack)
    expect(grown).toMatchObject({ ok: true, character: { species: 'sparkcat', gender: 'F', ability: 'charm' } })
    expect(evolved({ ...kitten, gender: 'M' }, 'sparkcat', progressPack)).toMatchObject({ ok: true, character: { ability: 'trick' } })
  })
})

describe('the Pokémon a character is, in the form it keeps (decision 389)', () => {
  const mouse = (form?: string) => pokemonNow(formsPack, { species: 'sparkmouse', gender: 'M', form })

  it('is its form for life: its types, stats, Abilities, moves, evolutions, picture, icon and names, played by the form\'s name', () => {
    expect(mouse('sparkmousenorth')).toMatchObject({
      id: 'sparkmouse',
      num: formsPack.species.sparkmouse?.num,
      name: { en: 'Northern Sparkmouse' },
      formName: { en: 'Northern Sparkmouse' },
      form: 'sparkmousenorth',
      types: ['Ice'],
      abilities: ['chill', 'frost'],
      hiddenAbility: 'frost',
      learnset: [{ move: 'tackle', level: 1 }],
      evolutions: [{ to: 'sparkrat', form: 'sparkratnorth' }],
      spriteFile: 'sparkmouse-north',
      iconCell: 1200,
      engineSpecies: 'sparkmousenorth',
    })
  })

  it('learns as its species when the form says nothing of its moves', () => {
    expect(pokemonNow(formsPack, { species: 'sparkrat', gender: 'M', form: 'sparkratnorth' })?.learnset).toEqual(formsPack.species.sparkrat?.learnset)
  })

  it('is its species in all but its picture, icon and name for a form of looks only, played as its species', () => {
    const spotted = mouse('sparkmousespotted')
    expect(spotted).toMatchObject({ name: { en: 'Spotted Sparkmouse' }, spriteFile: 'sparkmouse-spotted', iconCell: 1202, engineSpecies: 'sparkmouse' })
    expect(spotted?.types).toEqual(formsPack.species.sparkmouse?.types)
  })

  it('is its species for a form it does not keep: one a fight brings, one of another species, one the data lacks', () => {
    for (const form of ['sparkmousesunny', 'sparkratnorth', 'sparkmousegone']) expect(mouse(form)).toMatchObject({ engineSpecies: 'sparkmouse', iconCell: formsPack.species.sparkmouse?.num })
    expect(mouse(undefined)?.form).toBeUndefined()
  })
})

describe('the form an item held or a move known gives (decisions 389, 393 and 394)', () => {
  const mouse = (changes: { heldItem?: string; moves?: { id: string }[]; form?: string } = {}) => pokemonNow(formsPack, { species: 'sparkmouse', gender: 'M', ...changes })

  it('is taken while the item is held: its types, stats, picture and name, played by the form\'s name, never kept', () => {
    expect(mouse({ heldItem: 'flameplate' })).toMatchObject({ types: ['Fire'], baseStats: { atk: 90 }, name: { en: 'Flame Sparkmouse' }, spriteFile: 'sparkmouse-flame', engineSpecies: 'sparkmouseplate', given: 'sparkmouseplate' })
    expect(mouse({ heldItem: 'stone' })).toMatchObject({ engineSpecies: 'sparkmouse' })
    expect(mouse({ heldItem: 'flameplate' })?.form).toBeUndefined()
  })

  it('leaves what its sheet may choose to the form it keeps: its Abilities and its moves', () => {
    const plain = mouse()
    expect(mouse({ heldItem: 'flameplate' })).toMatchObject({ abilities: plain?.abilities, learnset: plain?.learnset })
  })

  it('is taken while the move is known, and only from the Pokémon it is given to', () => {
    expect(mouse({ moves: [{ id: 'tackle' }, { id: 'secretsword' }] })).toMatchObject({ engineSpecies: 'sparkmouseresolute', types: ['Electric', 'Fighting'] })
    expect(mouse({ form: 'sparkmousenorth', heldItem: 'flameplate' })).toMatchObject({ engineSpecies: 'sparkmousenorth' })
  })

  it('gives the Ability at the place its sheet keeps in the form it is given (decision 431)', () => {
    const own = formsPack.species.sparkmouse
    const [first] = own?.abilities ?? []
    expect(abilityNow(formsPack, { species: 'sparkmouse', gender: 'M', heldItem: 'flameplate', ability: first ?? '' })).toBe('blaze')
    expect(abilityNow(formsPack, { species: 'sparkmouse', gender: 'M', heldItem: 'flameplate', ability: own?.hiddenAbility ?? '' })).toBe('heat')
    expect(abilityNow(formsPack, { species: 'sparkmouse', gender: 'M', ability: first ?? '' })).toBe(first)
  })
})
