import { describe, expect, it } from 'vitest'
import { type FormRecord, type SortRecord, fightFormProblems, fightForms, sortForms } from './forms.ts'

/** A made-up form of "Vane", which a fight brings. */
const form = (forme: string, part: Partial<FormRecord> = {}): FormRecord => ({ id: `vane${forme.toLowerCase().replace(/[^a-z]/g, '')}`, baseSpecies: 'Vane', forme, battleOnly: 'Vane', ...part })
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
    const lasting: FormRecord = { id: 'vanenorth', baseSpecies: 'Vane', forme: 'North', requiredAbility: 'Forecast' }
    expect(found([lasting, form('Zen', { battleOnly: 'Vane-Far', requiredAbility: 'Calm' })])).toEqual([])
  })

  it('take a form of several from the first it names', () => {
    expect(found([form('Crowned', { battleOnly: ['Vane', 'Vane-Far'], requiredAbility: 'Calm' })])).toEqual(['vane vane-crowned'])
  })

  it('take one the records do not say anything brings, by a ruling', () => {
    const ruled = { vanecrowned: { decision: 1, why: 'the engine crowns it as the fight starts' } }
    expect(fightForms([form('Crowned'), form('Stone')], playable, ruled).map(({ spriteFile }) => spriteFile)).toEqual(['vane-crowned'])
  })
})

describe('a ruling on a form a fight brings', () => {
  const ruled = { vanecrowned: { decision: 1, why: 'the engine crowns it as the fight starts' } }

  it('stands for a form only a fight brings of a playable Pokémon, which the records do not say anything brings', () => {
    expect(fightFormProblems([form('Crowned')], playable, ruled)).toEqual([])
  })

  it('stops the build when it answers no such form, or when the records already say what brings it', () => {
    expect(fightFormProblems([], playable, ruled)).toHaveLength(1)
    expect(fightFormProblems([form('Crowned')], new Set(), ruled)).toHaveLength(1)
    expect(fightFormProblems([form('Crowned', { battleOnly: undefined })], playable, ruled)).toHaveLength(1)
    expect(fightFormProblems([form('Crowned', { requiredAbility: 'Calm' })], playable, ruled)).toHaveLength(1)
  })
})

describe('the sort of every form, by what the engine says of it', () => {
  /** A made-up form of "Vane", saying nothing but its name until told. */
  const any = (forme: string, part: Partial<SortRecord> = {}): SortRecord => ({ id: `vane${forme.toLowerCase().replace(/[^a-z]/g, '')}`, baseSpecies: 'Vane', forme, cosmetic: false, ...part })
  const sorted = (records: SortRecord[], rulings: Parameters<typeof sortForms>[2] = {}) => sortForms(records, playable, rulings)
  const kinds = (records: SortRecord[], rulings: Parameters<typeof sortForms>[2] = {}) => sorted(records, rulings).forms.map(({ entry, kind, from }) => `${entry.forme}: ${kind} from ${from}`)

  it('takes a fight first, then an item, a move, a change, looks, and life for the rest', () => {
    expect(
      kinds([
        any('Sunny', { battleOnly: 'Vane', requiredAbility: 'Forecast' }),
        any('Plate', { requiredItems: ['Iron Plate'] }),
        any('Core', { requiredItem: 'Core', changesFrom: 'Vane' }),
        any('Resolute', { requiredMove: 'Old Song' }),
        any('Wash', { changesFrom: 'Vane' }),
        any('North', { cosmetic: true }),
        any('Alola'),
      ]),
    ).toEqual(['Sunny: fight from vane', 'Plate: item from vane', 'Core: item from vane', 'Resolute: move from vane', 'Wash: change from vane', 'North: looks from vane', 'Alola: life from vane'])
  })

  it('changes a form from the form it names, and brings a fight form from a form that is in', () => {
    const records = [any('Cosplay'), any('Rock Star', { changesFrom: 'Vane-Cosplay' }), any('Cosplay Zen', { battleOnly: 'Vane-Cosplay', requiredAbility: 'Calm' })]
    expect(kinds(records)).toEqual(['Cosplay: life from vane', 'Rock Star: change from vanecosplay', 'Cosplay Zen: fight from vanecosplay'])
  })

  it('takes a Mega Evolution, a Primal Reversion and an Ultra Burst as forms a fight brings, each with how it is taken (decisions 559 to 566)', () => {
    const result = sorted([
      any('Mega', { isMega: true, battleOnly: 'Vane', requiredItem: 'Vanite' }),
      any('Mega Z', { battleOnly: 'Vane', requiredItem: 'Vanite Z', isNonstandard: 'Future' }),
      any('Mega Sky', { isMega: true, battleOnly: 'Vane', requiredMove: 'Sky Song' }),
      any('Primal', { isPrimal: true, battleOnly: 'Vane', requiredItem: 'Old Orb' }),
      any('Ultra', { battleOnly: ['Vane', 'Vane-Mega'], requiredItem: 'Light Z' }),
    ])
    expect(result.forms.map(({ entry, kind, from, alsoFrom, transform }) => `${entry.forme}: ${kind} ${transform} from ${[from, ...(alsoFrom ?? [])].join(' or ')}`)).toEqual([
      'Mega: fight mega from vane',
      'Mega Z: fight mega from vane',
      'Mega Sky: fight mega from vane',
      'Primal: fight primal from vane',
      'Ultra: fight ultra from vane or vanemega',
    ])
    expect(result.problems).toEqual([])
  })

  it('takes a Gigantamax form as what a Dynamax shows of the Pokémon it changes from (decisions 559 and 563)', () => {
    expect(kinds([any('Gmax', { changesFrom: 'Vane' }), any('Cosplay'), any('Cosplay Gmax', { changesFrom: 'Vane-Cosplay', battleOnly: 'Vane-Cosplay' })])).toEqual([
      'Gmax: gigantamax from vane',
      'Cosplay: life from vane',
      'Cosplay Gmax: gigantamax from vanecosplay',
    ])
  })

  it('takes a form a ruling says only enemies are (decision 567), and leaves out a form by a ruling', () => {
    const result = sorted([any('Max'), any('Neutral')], { enemyForms: { vanemax: { decision: 9, why: 'enemies only' } }, formsOut: { vaneneutral: { decision: 9, why: 'the engine\'s own' } } })
    expect(result.forms.map(({ entry, kind }) => `${entry.forme}: ${kind}`)).toEqual(['Max: enemy'])
    expect(result.out.map(({ entry, decision }) => `${entry.forme} ${decision}`)).toEqual(['Neutral 9'])
    expect(result.problems).toEqual([])
  })

  it('takes a form from one built apart, as a female form is', () => {
    const records = [any('F Mega', { battleOnly: 'Vane-F', requiredItem: 'Vanite' })]
    expect(sortForms(records, playable, {}).problems).toHaveLength(1)
    expect(sortForms(records, playable, {}, new Set(['vanef'])).problems).toEqual([])
  })

  it('stops on what it cannot sort: another flag than "Past" ("Future" but for a Mega), a form a fight brings by an item that is no Mega, Primal or Ultra form, a Mega nothing brings', () => {
    const result = sorted([
      any('Starter', { isNonstandard: 'LGPE' }),
      any('Alola', { isNonstandard: 'Future' }),
      any('Crowned', { battleOnly: 'Vane', requiredItem: 'Old Sword' }),
      any('Mega', { isMega: true, battleOnly: 'Vane' }),
    ])
    expect(result.forms).toEqual([])
    expect(result.problems).toHaveLength(4)
  })

  it('takes a "Past" form in, as Past species are', () => {
    expect(kinds([any('Alola', { isNonstandard: 'Past' })])).toEqual(['Alola: life from vane'])
  })

  it('stops on a ruling that answers no form', () => {
    expect(sorted([], { formsOut: { vanegone: { decision: 9, why: 'gone' } } }).problems).toHaveLength(1)
    expect(sorted([], { enemyForms: { vanegone: { decision: 9, why: 'gone' } } }).problems).toHaveLength(1)
    // A ruling naming a Gigantamax form as one only enemies are answers no form for life.
    expect(sorted([any('Gmax', { changesFrom: 'Vane' })], { enemyForms: { vanegmax: { decision: 9, why: 'no' } } }).problems).toHaveLength(1)
  })

  it('stops on a form taken from one that is not in the game data', () => {
    const result = sorted([any('Rock Star', { changesFrom: 'Vane-Cosplay' })])
    expect(result.forms).toEqual([])
    expect(result.problems).toHaveLength(1)
  })

  it('sorts only the forms of the species of the game data', () => {
    expect(kinds([any('Alola', { baseSpecies: 'Other' })])).toEqual([])
  })
})
