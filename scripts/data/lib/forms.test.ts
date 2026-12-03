import { describe, expect, it } from 'vitest'
import { type FormRecord, fightForms } from './forms.ts'

/** A made-up form of "Vane", which a fight brings. */
const form = (forme: string, part: Partial<FormRecord> = {}): FormRecord => ({ baseSpecies: 'Vane', forme, battleOnly: 'Vane', ...part })
const playable = new Set(['vane'])
const found = (records: FormRecord[]) => fightForms(records, playable).map(({ of, spriteFile }) => `${of} ${spriteFile}`)

describe('the forms a fight can bring', () => {
  it('are those an Ability or a move brings of a playable Pokémon, each with the name of its sprites\' files', () => {
    expect(found([form('Sunny', { requiredAbility: 'Forecast' }), form('Step Two', { requiredMove: 'Old Song' })])).toEqual(['vane vane-sunny', 'vane vane-steptwo'])
  })

  it('leave out a form an item brings, a Mega Evolution whatever brings it, and a form nothing is said to bring', () => {
    expect(found([form('Stone'), form('Mega', { requiredMove: 'Ascent', isMega: true }), form('Primal', { requiredAbility: 'Sea', isPrimal: true })])).toEqual([])
  })

  it('leave out a form a fight does not bring, and one of a Pokémon that is not playable', () => {
    const lasting: FormRecord = { baseSpecies: 'Vane', forme: 'North', requiredAbility: 'Forecast' }
    expect(found([lasting, form('Zen', { battleOnly: 'Vane-Far', requiredAbility: 'Calm' })])).toEqual([])
  })

  it('take a form of several from the first it names', () => {
    expect(found([form('Crowned', { battleOnly: ['Vane', 'Vane-Far'], requiredAbility: 'Calm' })])).toEqual(['vane vane-crowned'])
  })
})
