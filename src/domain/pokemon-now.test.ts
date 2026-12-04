import { describe, expect, it } from 'vitest'
import { expForLevel } from '../game-rules/exp'
import type { CharacterDocument } from '../shared/schema/character'
import { checkCharacter, statsOf } from './character-check'
import { evolved } from './evolution'
import { pokemonNow } from './pokemon-now'
import { progressPack } from './progress-pack'
import { newcomer, testRules } from './test-pack'

// In the progress pack the cat is split by gender: its females are its female form (decision 409).
const cat = (gender: CharacterDocument['gender'], changes: Partial<CharacterDocument> = {}): CharacterDocument =>
  newcomer({ species: 'sparkcat', gender, ability: 'keen', level: 30, exp: expForLevel(30), moves: [{ id: 'tackle', ppUps: 0, pp: 35 }], ...changes })

describe('the Pokémon a character is, as it is (decision 409)', () => {
  it('is the female form for a female of a species split by gender, played by the form\'s name', () => {
    expect(pokemonNow(progressPack, 'sparkcat', 'F')).toMatchObject({
      id: 'sparkcat',
      name: { en: 'sparkcat' },
      abilities: ['keen', 'sly', 'charm'],
      hiddenAbility: 'charm',
      baseStats: { hp: 95 },
      engineSpecies: 'sparkcatf',
    })
    expect(pokemonNow(progressPack, 'sparkcat', 'F')?.learnset.map((entry) => entry.move)).toContain('glitter')
  })

  it('is its species for a male, for a species with no female form, and nothing for a species the data lacks', () => {
    expect(pokemonNow(progressPack, 'sparkcat', 'M')).toMatchObject({ abilities: ['keen', 'sly', 'trick'], hiddenAbility: 'trick', engineSpecies: 'sparkcat' })
    expect(pokemonNow(progressPack, 'sparkrat', 'F')).toMatchObject({ id: 'sparkrat', engineSpecies: 'sparkrat' })
    expect(pokemonNow(progressPack, 'nowhere', 'F')).toBeUndefined()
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
