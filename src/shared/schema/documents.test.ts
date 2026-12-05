import { describe, expect, it } from 'vitest'
import { newcomer, testRules } from '../../domain/test-pack'
import { CAMPAIGN_SCHEMA_VERSION, readCampaign } from './campaign'
import { CHARACTER_SCHEMA_VERSION, readCharacter } from './character'

const campaign = { kind: 'denborn.campaign', schemaVersion: CAMPAIGN_SCHEMA_VERSION, id: 'campaign-0001', revision: 0, dataPackVersion: 'test-pack', name: 'Test', rulesHistory: [testRules()], characters: [newcomer()], encounters: [] }

describe('reading a saved document', () => {
  it('gives the document back when it is well formed', () => {
    expect(readCharacter(newcomer())).toEqual({ ok: true, value: newcomer() })
    expect(readCampaign(campaign)).toEqual({ ok: true, value: campaign })
  })

  it('reads a campaign saved before sessions and encounters existed as one nobody joined and nothing was prepared for', () => {
    const older: Partial<typeof campaign> = { ...campaign }
    delete older.characters
    delete older.encounters
    expect(readCampaign(older)).toEqual({ ok: true, value: { ...campaign, characters: [], encounters: [] } })
  })

  it('reads a campaign whose rules were saved before the rule on forms as one where forms change freely (decision 389)', () => {
    const before: Partial<ReturnType<typeof testRules>> = testRules()
    delete before.forms
    expect(readCampaign({ ...campaign, rulesHistory: [before] })).toEqual({ ok: true, value: campaign })
  })

  describe('of the first version, before roles and move groups', () => {
    // As the app wrote them then: rules without roles nor move groups.
    const firstRules: Partial<ReturnType<typeof testRules>> = testRules()
    delete firstRules.roles
    delete firstRules.moveGroups
    const firstCharacter = { ...newcomer(), schemaVersion: 1, rules: firstRules }
    const firstCampaign = { ...campaign, schemaVersion: 1, rulesHistory: [firstRules, { ...firstRules, version: 2 }], characters: [{ ...newcomer(), schemaVersion: 1 }] }

    it('reads a character, its rules with no role on and no move group: what they meant then', () => {
      expect(readCharacter(firstCharacter)).toEqual({ ok: true, value: { ...newcomer(), rules: testRules() } })
    })

    it('reads a campaign, every version of its rules and every character it keeps', () => {
      expect(readCampaign(firstCampaign)).toEqual({ ok: true, value: { ...campaign, rulesHistory: [testRules(), testRules({ version: 2 })] } })
    })

    it('still refuses what was malformed then', () => {
      expect(readCharacter({ ...firstCharacter, level: 101 })).toMatchObject({ ok: false, reason: 'malformed' })
    })
  })

  describe('of the second version, before the play record', () => {
    const secondCharacter = { ...newcomer(), schemaVersion: 2 }

    it('reads a character as it was, with no creation date and no time in sessions (decision 328)', () => {
      expect(readCharacter(secondCharacter)).toEqual({ ok: true, value: newcomer() })
    })

    it('reads a campaign and every character it keeps, whatever version each says', () => {
      const secondCampaign = { ...campaign, schemaVersion: 2, characters: [secondCharacter, { ...newcomer({ id: 'character-0002' }), schemaVersion: 1 }] }
      expect(readCampaign(secondCampaign)).toEqual({ ok: true, value: { ...campaign, characters: [newcomer(), newcomer({ id: 'character-0002' })] } })
    })
  })

  describe('of the third version, before Sketch kept what it copies', () => {
    it('reads a character as it was, with nothing sketched (decision 386)', () => {
      expect(readCharacter({ ...newcomer({ createdOn: '2026-11-20' }), schemaVersion: 3 })).toEqual({ ok: true, value: newcomer({ createdOn: '2026-11-20' }) })
    })
  })

  describe('of the fourth version, before an evolution counted the uses of a move', () => {
    it('reads a character as it was, with nothing counted (decisions 397 and 398)', () => {
      expect(readCharacter({ ...newcomer({ sketched: ['spark'] }), schemaVersion: 4 })).toEqual({ ok: true, value: newcomer({ sketched: ['spark'] }) })
    })
  })

  describe('of the fifth version, before forms', () => {
    it('reads a character as it was, of its species\' own form, with nothing a form\'s evolution counts (decision 389)', () => {
      expect(readCharacter({ ...newcomer({ moveUses: [{ move: 'spark', uses: 2 }] }), schemaVersion: 5 })).toEqual({ ok: true, value: newcomer({ moveUses: [{ move: 'spark', uses: 2 }] }) })
    })
  })

  it('reads a campaign of its own version that keeps characters of older ones, each brought up to date', () => {
    const saved = { ...campaign, characters: [{ ...newcomer({ sketched: ['spark'] }), schemaVersion: 4 }, { ...newcomer({ id: 'character-0002', createdOn: '2026-11-20' }), schemaVersion: 3 }] }
    expect(readCampaign(saved)).toEqual({ ok: true, value: { ...campaign, characters: [newcomer({ sketched: ['spark'] }), newcomer({ id: 'character-0002', createdOn: '2026-11-20' })] } })
  })

  it('keeps its uses of a move, and refuses a count that is not a whole number of uses', () => {
    const fighter = newcomer({ moveUses: [{ move: 'spark', uses: 12 }] })
    expect(readCharacter(JSON.parse(JSON.stringify(fighter)))).toEqual({ ok: true, value: fighter })
    expect(readCharacter({ ...fighter, moveUses: [{ move: 'spark', uses: 0 }] })).toMatchObject({ ok: false, reason: 'malformed' })
    expect(readCharacter({ ...fighter, moveUses: [{ move: 'spark', uses: 2.5 }] })).toMatchObject({ ok: false, reason: 'malformed' })
  })

  it('keeps the moves a character sketched, and refuses what is not a list of moves', () => {
    const painter = newcomer({ sketched: ['spark', 'megabolt'] })
    expect(readCharacter(JSON.parse(JSON.stringify(painter)))).toEqual({ ok: true, value: painter })
    expect(readCharacter({ ...painter, sketched: ['Not A Move'] })).toMatchObject({ ok: false, reason: 'malformed' })
  })

  it('keeps a character’s play record, and refuses one that is not a day or a count of seconds', () => {
    const played = newcomer({ createdOn: '2026-11-20', sessionSeconds: 12_000 })
    expect(readCharacter(JSON.parse(JSON.stringify(played)))).toEqual({ ok: true, value: played })
    expect(readCharacter({ ...played, createdOn: '20/11/2026' })).toMatchObject({ ok: false, reason: 'malformed' })
    expect(readCharacter({ ...played, sessionSeconds: -1 })).toMatchObject({ ok: false, reason: 'malformed' })
  })

  it('refuses rules that leave a player no item pack to pick', () => {
    const packless = { ...campaign, rulesHistory: [testRules({ itemPacks: [], roles: [] })] }
    expect(readCampaign(packless)).toMatchObject({ ok: false, reason: 'malformed' })
    expect(readCampaign({ ...campaign, rulesHistory: [testRules({ itemPacks: [], roles: ['bastion'] })] })).toMatchObject({ ok: true })
  })

  it('survives the trip through a JSON file', () => {
    const file: unknown = JSON.parse(JSON.stringify({ ...newcomer(), rules: testRules() }))
    expect(readCharacter(file)).toMatchObject({ ok: true, value: { nickname: 'Volt', rules: { version: 1 } } })
  })

  it.each([null, 'a string', 42, [], {}, { kind: 'denborn.campaign', schemaVersion: CAMPAIGN_SCHEMA_VERSION }])('says %j is not a character at all', (input) => {
    expect(readCharacter(input)).toEqual({ ok: false, reason: 'not-this-kind' })
  })

  it('refuses a document written by a newer version of the app, rather than half-read it', () => {
    const next = CHARACTER_SCHEMA_VERSION + 1
    expect(readCharacter({ ...newcomer(), schemaVersion: next })).toEqual({ ok: false, reason: 'newer-version', found: next })
  })

  it('says where a malformed document is wrong', () => {
    const result = readCharacter({ ...newcomer(), level: 101, moves: [] })
    expect(result.ok).toBe(false)
    if (result.ok || result.reason !== 'malformed') throw new Error('expected a malformed document')
    expect(result.issues.map((issue) => issue.split(':')[0])).toEqual(['level', 'moves'])
  })

  it('drops what it does not know instead of keeping it', () => {
    const result = readCharacter({ ...newcomer(), extra: 'unexpected' })
    expect(result.ok && 'extra' in result.value).toBe(false)
  })

  it('refuses a list longer than a document may hold', () => {
    const tooMany = Array.from({ length: 7 }, (_, index) => ({ id: `move${index}`, ppUps: 0, pp: 1 }))
    expect(readCharacter({ ...newcomer(), moves: tooMany })).toMatchObject({ ok: false, reason: 'malformed' })
  })
})
