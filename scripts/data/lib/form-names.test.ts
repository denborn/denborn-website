import { describe, expect, it } from 'vitest'
import { distinctFormNames, formNames, localizedNames } from './form-names.ts'

const languages = { en: '9', fr: '5' }
const forms = [
  { id: '1', identifier: 'vane-north', pokemon_id: '10' },
  { id: '2', identifier: 'vane-far-breed', pokemon_id: '11' },
]
const names = [
  { pokemon_form_id: '1', local_language_id: '9', form_name: 'Northern Form', pokemon_name: 'Northern Vane' },
  { pokemon_form_id: '1', local_language_id: '5', form_name: 'Forme du Nord', pokemon_name: 'Vane du Nord' },
  { pokemon_form_id: '2', local_language_id: '9', form_name: 'Far Breed', pokemon_name: '' },
]

describe("a form's names, from PokéAPI's tables", () => {
  it('finds a form by its identifier, and by the table of exceptions where the ids differ', () => {
    const found = formNames(forms, names, languages, { vanefar: 'vane-far-breed' })
    expect(found.rowOf('vanenorth')?.pokemonId).toBe('10')
    expect(found.rowOf('vanefar')?.identifier).toBe('vane-far-breed')
    expect(found.rowOf('vanesouth')).toBeUndefined()
    expect(found.problems(new Set(['vanenorth', 'vanefar']))).toEqual([])
  })

  it('stops on an exception that names no form, names what PokéAPI lacks, or is not needed', () => {
    expect(formNames(forms, names, languages, { vanegone: 'vane-far-breed' }).problems(new Set(['vanenorth']))).toHaveLength(1)
    expect(formNames(forms, names, languages, { vanefar: 'vane-lost' }).problems(new Set(['vanefar']))).toHaveLength(1)
    expect(formNames(forms, names, languages, { vanenorth: 'vane-north' }).problems(new Set(['vanenorth']))).toHaveLength(1)
  })

  it('gives both names in both languages, taking the other name, then English, where one is missing, and says what was missing', () => {
    const found = formNames(forms, names, languages, { vanefar: 'vane-far-breed' })
    expect(localizedNames(found.rowOf('vanenorth'), 'Vane-North')).toEqual({ name: { en: 'Northern Vane', fr: 'Vane du Nord' }, formName: { en: 'Northern Form', fr: 'Forme du Nord' }, missing: [] })
    expect(localizedNames(found.rowOf('vanefar'), 'Vane-Far')).toEqual({ name: { en: 'Far Breed', fr: 'Far Breed' }, formName: { en: 'Far Breed', fr: 'Far Breed' }, missing: ['fr'] })
    expect(localizedNames(undefined, 'Vane-South')).toMatchObject({ name: { en: 'Vane-South' }, missing: ['en', 'fr'] })
  })
})

describe("a form's own name, among its species' others", () => {
  const form = (id: string, of: string, en: string, fr: string) => ({ id, of, name: { en: `${en} Vane`, fr: `Vane ${fr}` }, formName: { en, fr: 'Forme du Nord' } })

  it('is its whole name, in a language where another form of its species shares it', () => {
    const { forms, renamed } = distinctFormNames([form('vanefire', 'vane', 'Fire Breed', 'Feu'), form('vanewater', 'vane', 'Water Breed', 'Eau'), form('gustnorth', 'gust', 'Northern Form', 'Nord')])
    expect(forms.map((one) => one.formName)).toEqual([
      { en: 'Fire Breed', fr: 'Vane Feu' },
      { en: 'Water Breed', fr: 'Vane Eau' },
      { en: 'Northern Form', fr: 'Forme du Nord' },
    ])
    expect(renamed).toEqual(['vanefire (fr)', 'vanewater (fr)'])
  })
})
