/**
 * What the app wrote on 2026-12-08, before the campaigns rework (decisions
 * 572 to 584), kept here letter for letter: a creation code, a campaign, a
 * character's file and a character code, all on the tests' made-up game data.
 * They are never written again: what they are read as is what a device that
 * kept them finds after an update.
 */
import { describe, expect, it } from 'vitest'
import { openCharacter } from '../domain/open-character'
import { testPack } from '../domain/test-pack'
import { decodeCharacterCode, decodeCreationCode } from './codec/codes'
import { CAMPAIGN_SCHEMA_VERSION, readCampaign } from './schema/campaign'
import { CHARACTER_SCHEMA_VERSION, readCharacter } from './schema/character'
import { campaignRules } from './schema/rules'

/** A creation code of format 3, for the second version of the rules below; then the same in a QR code's capitals. */
const CREATION_CODE = 'dnr3.JYo7DsIwEETvMvVGskEWNSBugERhuTBhlVj52Nq4gNuzTjTVvPc8Km-1K7GfQOjjUmIa1s4YY_U_1YG8JdyuA8iRM4baPLYxCn8QyHs8vmXOwqKpR8k15RV0VoU3i_xANoT27nNalOyZ5MKHCHRyl4ZeHOu4a0xcKprS4A8'
const CREATION_CODE_QR =
  'DNR3.EWFDWDWCGAIEJ3ZS6VDLEQIWGUQG5ACEMG4TAYMVLD45RWVYQDN3GTRU2W6POPBKN62SXMM7IDUOGUTCDLLM4GDD6U75LAN4EXOK4A6ISEZYNWR4WYYQU7YQZB5TZPTFZ3BKFKKHZE26KFLUK2CTPC74IA3IJ5XOONNJJ3EZ4TBIOCDUOKLYMXQ45O4GWTC4FKNNFYAP'

/** A character code of format 6. */
const CHARACTER_CODE =
  'dnc6.hY7NCgIxDITfZc4jpC4FH0S8lD3EWnTZn5ZuPejTG2RBPUlyyTdkZgLiTavGlupORBwoREtr2xWNI4ioc9HhumwqjqaBjliL1nHO9zUZPeXpTT3d3hPnPF2MPrWAwQt_t2cQi9nmzxXQrMhkIcLO972Zp1of5htQchvyAnaGvQjd4fP6ZfIC'

const FIRST_RULES =
  '{"version":1,"species":["sparkmouse","stonegolem"],"startingLevel":5,"startingMoney":500,"natures":"chosen","forms":"free","moveAccess":"level-up","commonMoves":["shared"],"moveGroups":[],"roles":[],"itemPacks":[{"name":"Explorer","items":[{"item":"potion","quantity":3},{"item":"berry","quantity":1}]},{"name":"Climber","items":[{"item":"rope","quantity":1}]}]}'
const SECOND_RULES =
  '{"version":2,"species":["sparkmouse","stonegolem"],"startingLevel":5,"startingMoney":500,"natures":"chosen","forms":"offered","moveAccess":"level-up","commonMoves":["shared"],"moveGroups":[{"name":"Weather","moves":["kept"]}],"roles":["lifekeeper","gambler"],"itemPacks":[{"name":"Explorer","items":[{"item":"potion","quantity":3},{"item":"berry","quantity":1}]},{"name":"Climber","items":[{"item":"rope","quantity":1}]}]}'
const CHARACTER =
  '{"kind":"denborn.character","schemaVersion":7,"id":"character-0001","revision":0,"dataPackVersion":"test-pack","campaign":{"id":"campaign-0001","name":"Test","rulesVersion":1},"species":"sparkmouse","nickname":"Volt","gender":"F","level":5,"exp":125,"nature":"bold","ability":"zap","attributes":{"creation":{"strength":50,"dexterity":50,"endurance":50,"perception":50,"charisma":50,"intelligence":50},"gained":{"strength":0,"dexterity":0,"endurance":0,"perception":0,"charisma":0,"intelligence":0}},"ivs":{"hp":0,"atk":0,"def":0,"spa":0,"spd":0,"spe":0},"evs":{"hp":0,"atk":0,"def":0,"spa":0,"spd":0,"spe":0},"moves":[{"id":"tackle","ppUps":0,"pp":35}],"heldItem":"berry","bag":[{"item":"potion","quantity":3}],"money":500,"hp":18,"condition":{"state":"standing"}}'

/** A character's file of version 7: the character with the rules it was made under. */
const CHARACTER_FILE = `${CHARACTER.slice(0, -1)},"rules":${FIRST_RULES}}`
/** A campaign of version 3, with two versions of its rules and the character it keeps. */
const CAMPAIGN = `{"kind":"denborn.campaign","schemaVersion":3,"id":"campaign-0001","revision":4,"dataPackVersion":"test-pack","name":"Test","rulesHistory":[${FIRST_RULES},${SECOND_RULES}],"characters":[${CHARACTER}],"encounters":[]}`

const parsed = (text: string): Record<string, unknown> => JSON.parse(text) as Record<string, unknown>

/** Rules of then as they are read now (decisions 578 and 579): without their common moves, move groups and item packs, giving no object. */
function rulesNow(text: string): Record<string, unknown> {
  const rules = parsed(text)
  delete rules.commonMoves
  delete rules.moveGroups
  delete rules.itemPacks
  return { ...rules, items: [] }
}

const rulesNowOf = (text: string) => campaignRules.parse(rulesNow(text))

describe('what the app wrote before the campaigns rework', () => {
  const firstRules = rulesNow(FIRST_RULES)
  const secondRules = rulesNow(SECOND_RULES)
  const character = { ...parsed(CHARACTER), schemaVersion: CHARACTER_SCHEMA_VERSION }

  it('a creation code is read as the campaign and the rules it carried, with no look', () => {
    const invitation = { campaign: { id: 'campaign-0001', name: 'Test' }, dataPackVersion: 'test-pack', rules: { ...secondRules, version: 1 } }
    expect(decodeCreationCode(CREATION_CODE, testPack.species)).toEqual({ ok: true, value: invitation })
    expect(decodeCreationCode(CREATION_CODE_QR, testPack.species)).toEqual({ ok: true, value: invitation })
  })

  it('a campaign is read with every version of its rules and the character it keeps, in the forest, with no icon and no cutscene', () => {
    expect(readCampaign(parsed(CAMPAIGN))).toEqual({
      ok: true,
      value: { ...parsed(CAMPAIGN), schemaVersion: CAMPAIGN_SCHEMA_VERSION, look: { cutscenes: [], scene: 'forest' }, rulesHistory: [firstRules, secondRules], characters: [character] },
    })
  })

  it("a character's file is read with the rules it was made under", () => {
    expect(readCharacter(parsed(CHARACTER_FILE))).toEqual({ ok: true, value: { ...character, rules: firstRules } })
  })

  it('a character code is read as the character it carried', () => {
    expect(decodeCharacterCode(CHARACTER_CODE)).toEqual({ ok: true, value: character })
  })

  it('a character that knew a common move no longer passes its check (decision 579)', () => {
    // Volt as it was, knowing the campaign's common move, which no Pokémon of its species learns.
    const knowing = { ...parsed(CHARACTER), moves: [{ id: 'kept', ppUps: 0, pp: 10 }] }
    const read = readCharacter(knowing)
    expect(read.ok && openCharacter(read.value, rulesNowOf(FIRST_RULES), testPack)).toEqual({ ok: false, reason: 'character-invalid', problems: [{ kind: 'move-not-eligible', move: 'kept' }] })
  })
})
