import { describe, expect, it } from 'vitest'
import { sheetNumbers } from '../../domain/sheet'
import { newcomer, testPack, testRules } from '../../domain/test-pack'
import { FEATURE_LEVELS, enragedAttack } from '../../game-rules/class-features'
import { PUNCH_MOVES } from '../../game-rules/class-lists'
import { CLASSES, CLASS_IDS } from '../../game-rules/classes'
import { expForLevel } from '../../game-rules/exp'
import type { StatSpread } from '../../game-rules/stats'
import type { Invitation } from '../../shared/codec/codes'
import type { CharacterDocument } from '../../shared/schema/character'
import type { CreationDraft } from './draft'
import { type Flow, NEW_FLOW } from './flow'
import { recapOf, recapOfCharacter, trainedProfile } from './recap'

const spread = (values: Partial<StatSpread> = {}): StatSpread => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0, ...values })
const base = spread({ hp: 35, atk: 55, def: 40, spa: 50, spd: 50, spe: 90 })

describe('what training makes of base stats', () => {
  it('is the base stats themselves with no TV and no nature', () => {
    expect(trainedProfile(base, spread())).toEqual(base)
  })

  it('adds half a point for each TV', () => {
    expect(trainedProfile(base, spread({ spe: 94, hp: 31 }))).toMatchObject({ spe: 90 + 47, hp: 35 + 15.5, atk: 55 })
  })

  it('raises one stat by a tenth and lowers another, TV included', () => {
    const made = trainedProfile(base, spread({ spe: 20 }), { plus: 'spe', minus: 'spa' })
    expect(made.spe).toBeCloseTo(110)
    expect(made.spa).toBeCloseTo(45)
    expect(made.atk).toBe(55)
  })

  it('changes nothing for a nature that raises and lowers the same stat', () => {
    expect(trainedProfile(base, spread(), { plus: 'atk', minus: 'atk' })).toEqual(base)
  })

  it('stops at the top of the scale', () => {
    expect(trainedProfile(spread({ hp: 250 }), spread({ hp: 94 })).hp).toBe(255)
  })
})

describe('what the top screen shows', () => {
  const invitation: Invitation = { campaign: { id: 'campaign-0001', name: 'Night Shift' }, dataPackVersion: 'test-pack', rules: testRules() }
  const flowWith = (draft: Partial<CreationDraft>, reached: Flow['reached'] = 'species'): Flow => ({ ...NEW_FLOW, campaign: 'campaign-0001', draft: { ...NEW_FLOW.draft, ...draft }, reached })

  it('knows nothing before a campaign is chosen', () => {
    expect(recapOf(NEW_FLOW, undefined, testPack)).toEqual({
      campaign: undefined,
      level: undefined,
      exp: undefined,
      species: undefined,
      nickname: '',
      gender: undefined,
      ability: undefined,
      nature: undefined,
      neutral: false,
      held: undefined,
      attributes: undefined,
      profile: undefined,
    })
  })

  it('has the campaign, its level and the EXP that goes with it once one is chosen', () => {
    expect(recapOf(flowWith({}), invitation, testPack)).toMatchObject({ campaign: 'Night Shift', level: 5, exp: expForLevel(5), species: undefined, profile: undefined })
  })

  it('has the Pokémon and its three sets of stats once it is chosen', () => {
    const recap = recapOf(flowWith({ species: 'sparkmouse', gender: 'F', ability: 'zap', nature: 'bold', ivs: spread({ spe: 10 }) }), invitation, testPack)
    expect(recap).toMatchObject({ species: { id: 'sparkmouse' }, gender: 'F', ability: 'zap', nature: { id: 'bold' } })
    expect(recap.profile?.base).toEqual(base)
    // Ten TV in Speed is five points of a base stat; Bold raises Defense and lowers Attack.
    expect(recap.profile?.trained.spe).toBe(95)
    expect(recap.profile?.trained.def).toBeCloseTo(44)
    expect(recap.profile?.trained.atk).toBeCloseTo(49.5)
  })

  it('has its stats at the campaign’s level, with the TV placed', () => {
    const veteran: Invitation = { ...invitation, rules: testRules({ startingLevel: 50 }) }
    const plain = recapOf(flowWith({ species: 'sparkmouse' }), veteran, testPack).profile?.stats
    const trained = recapOf(flowWith({ species: 'sparkmouse', ivs: spread({ spe: 10 }) }), veteran, testPack).profile?.stats
    // Ten TV are five points of Speed at level 50.
    expect(trained && plain && trained.spe - plain.spe).toBe(5)
    expect(trained?.hp).toBe(plain?.hp)
  })

  it('shows no nature where the campaign makes every Pokémon neutral', () => {
    const neutral: Invitation = { ...invitation, rules: testRules({ natures: 'neutral' }) }
    expect(recapOf(flowWith({ species: 'sparkmouse', nature: 'bold' }), neutral, testPack)).toMatchObject({ nature: undefined, neutral: true })
  })

  it('shows the roleplay attributes only once the player has been to their step, the identity (decision 302)', () => {
    expect(recapOf(flowWith({}, 'species'), invitation, testPack).attributes).toBeUndefined()
    expect(recapOf(flowWith({}, 'identity'), invitation, testPack).attributes).toEqual(NEW_FLOW.draft.attributes)
    expect(recapOf(flowWith({}, 'review'), invitation, testPack).attributes).toEqual(NEW_FLOW.draft.attributes)
  })

  it('shows its class, and what is held or that nothing is, only once a class is taken', () => {
    // A class open to every Pokémon: the test mouse may take it.
    const [forAll] = CLASS_IDS.filter((id) => !CLASSES[id].marks)
    if (forAll === undefined) throw new Error('The tests need a class open to every Pokémon')
    const classes: Invitation = { ...invitation, rules: testRules({ classes: [forAll] }) }
    expect(recapOf(flowWith({ species: 'sparkmouse', heldItem: 'berry' }, 'class'), classes, testPack)).toMatchObject({ class: undefined, held: undefined })
    expect(recapOf(flowWith({ species: 'sparkmouse', class: forAll }, 'class'), classes, testPack)).toMatchObject({ class: forAll, held: { item: undefined } })
    expect(recapOf(flowWith({ species: 'sparkmouse', class: forAll, heldItem: 'berry' }, 'review'), classes, testPack).held).toEqual({ item: 'berry' })
  })

  it('where the campaign has no class to take, shows what is held once the player has been to the step of its class', () => {
    expect(recapOf(flowWith({ species: 'sparkmouse', heldItem: 'berry' }, 'species'), invitation, testPack).held).toBeUndefined()
    expect(recapOf(flowWith({ species: 'sparkmouse', heldItem: 'berry' }, 'class'), invitation, testPack).held).toEqual({ item: 'berry' })
    expect(recapOf(flowWith({ species: 'sparkmouse' }, 'review'), invitation, testPack).held).toEqual({ item: undefined })
  })

  it('shows what Enraged adds to a Brawler’s Attack, its profile and its stats following its punch moves (decision 653)', () => {
    const [punch] = PUNCH_MOVES
    const level = FEATURE_LEVELS[1]
    const brawling: Invitation = { ...invitation, rules: testRules({ classes: ['brawler'], startingLevel: level }) }
    const plain = recapOf(flowWith({ species: 'sparkmouse', class: 'brawler', moves: ['tackle'] }), brawling, testPack).profile
    const punching = recapOf(flowWith({ species: 'sparkmouse', class: 'brawler', moves: [punch, 'tackle'] }), brawling, testPack).profile
    expect(punching?.base).toEqual({ ...plain?.base, atk: (plain?.base.atk ?? 0) + enragedAttack([punch]) })
    expect(punching?.stats.atk).toBeGreaterThan(plain?.stats.atk ?? 0)
    expect({ ...punching?.stats, atk: 0 }).toEqual({ ...plain?.stats, atk: 0 })
  })
})

describe('the top screen of a character’s sheet', () => {
  const numbersOf = (character: CharacterDocument) => {
    const numbers = sheetNumbers(character, testPack)
    if (!numbers) throw new Error('The test character’s species or nature is missing from the test pack')
    return numbers
  }

  it('shows everything as known, its HP and condition with it', () => {
    const volt = newcomer({ hp: 7, status: 'par' })
    const numbers = numbersOf(volt)
    expect(recapOfCharacter(volt, numbers, testPack)).toMatchObject({
      campaign: 'Test',
      level: 5,
      nickname: 'Volt',
      ability: 'zap',
      held: { item: 'berry' },
      attributes: numbers.attributes,
      vitals: { hp: 7, maxHp: numbers.stats.hp, status: 'par', condition: { state: 'standing' } },
    })
  })

  it('draws its trained shape from the TV it placed, and its figures from its stats', () => {
    const trained = newcomer({ ivs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 10 } })
    const recap = recapOfCharacter(trained, numbersOf(trained), testPack)
    expect(recap.profile?.stats).toEqual(numbersOf(trained).stats)
    expect(recap.profile && recap.profile.trained.spe - recap.profile.base.spe).toBeCloseTo(5)
  })

  it('says it is neutral when it has no nature, and that it holds nothing when it holds nothing', () => {
    const plain = newcomer({ nature: undefined, heldItem: undefined })
    expect(recapOfCharacter(plain, numbersOf(plain), testPack)).toMatchObject({ nature: undefined, neutral: true, held: { item: undefined } })
  })

  it('keeps a downed or dead character’s condition', () => {
    const downed = newcomer({ hp: 0, condition: { state: 'downed', stacks: 2 } })
    expect(recapOfCharacter(downed, numbersOf(downed), testPack).vitals?.condition).toEqual({ state: 'downed', stacks: 2 })
  })
})
