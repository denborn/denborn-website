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

/**
 * Rules of then as they are read now (decisions 578, 579 and 630): without their common moves, move groups and item
 * packs, giving no object, and with the classes their roles make in the roles' place.
 */
function rulesNow(text: string, classes: readonly string[]): Record<string, unknown> {
  const rules = parsed(text)
  delete rules.commonMoves
  delete rules.moveGroups
  delete rules.itemPacks
  delete rules.roles
  return { ...rules, classes, items: [] }
}

/** No role was on: no class is. */
const FIRST_CLASSES: readonly string[] = []
/** Lifekeeper and Gambler were on: Lifekeeper keeps its switch, the Gambler waits, and the classes that never were roles are on. */
const SECOND_CLASSES = ['lifekeeper', 'brawler', 'fighter']

const rulesNowOf = (text: string) => campaignRules.parse(rulesNow(text, FIRST_CLASSES))

describe('what the app wrote before the campaigns rework', () => {
  const firstRules = rulesNow(FIRST_RULES, FIRST_CLASSES)
  const secondRules = rulesNow(SECOND_RULES, SECOND_CLASSES)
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

/**
 * What the app wrote on 2026-12-09, before the classes (decisions 610 to
 * 665): rules with some roles on, with none and with all nine, a creation
 * code, a character and a campaign whose encounter has an enemy of each class.
 * Kept letter for letter as those above; `CHARACTER_CODE` above is also what
 * the app wrote for this character that day.
 */
const RULES_SOME_ROLES =
  '{"version":1,"species":["sparkmouse","stonegolem"],"startingLevel":5,"startingMoney":500,"natures":"chosen","forms":"free","moveAccess":"level-up","roles":["lifekeeper","bastion","berserker","gambler"],"items":[{"item":"potion","quantity":3},{"item":"berry","quantity":1}]}'
const RULES_NO_ROLE =
  '{"version":2,"species":["sparkmouse","stonegolem"],"startingLevel":5,"startingMoney":500,"natures":"chosen","forms":"free","moveAccess":"level-up","roles":[],"items":[{"item":"potion","quantity":3},{"item":"berry","quantity":1}]}'
const RULES_EVERY_ROLE =
  '{"version":3,"species":["sparkmouse","stonegolem"],"startingLevel":5,"startingMoney":300,"natures":"chosen","forms":"free","moveAccess":"level-up","roles":["lifekeeper","bastion","berserker","warden","striker","arcanist","saboteur","trickster","gambler"],"items":[{"item":"potion","quantity":3},{"item":"berry","quantity":1}]}'

/** A creation code of format 4, for the rules with every role on, with a campaign's look; then the same in a QR code's capitals. */
const CREATION_CODE_4 = 'dnr4.NY3BCsIwGIPfJecUWsu86zN4K_-hzjpG2f7SVsS3twojh_CRkAT01Lopcc4g5riVuC67sda6wbeRgcET18sCTvTW8tDk3N9DQNG-6g56YcA91foBncigE9FKrHnTV0tjalRzeqs-jDtDiKfW34fIFw'
const CREATION_CODE_4_QR =
  'DNR4.GWG4CCWCGAMIHXZF44KFVS545MZXQK77UHHDURWZ73JFNRFXW4FCHB7QSGIAJ5GUXIUXDTRA424JLOBOXOY5NOWBW6IYDQIT27FQETXU23ZNBZG435BUBUN65IHHUYOAHXK7UAM5ZCQBHUKKVR45GV2LMNVFI432VM7IYO2DRCT5NX4HZALQ'

/** The character above as the app wrote it that day: of version 8. */
const CHARACTER_8 = CHARACTER.replace('"schemaVersion":7', '"schemaVersion":8')
/** Its file: the character with the rules it was made under. */
const CHARACTER_8_FILE = `${CHARACTER_8.slice(0, -1)},"rules":${RULES_SOME_ROLES}}`

const ENEMIES = (['minion', 'elite', 'boss'] as const)
  .map(
    (mobClass, at) =>
      `{"id":"enemy-000${at + 1}","species":"stonegolem","gender":"N","level":7,"ability":"rocky","ivs":{"hp":0,"atk":0,"def":0,"spa":0,"spd":0,"spe":0},"evs":{"hp":0,"atk":0,"def":0,"spa":0,"spd":0,"spe":0},"moves":[{"id":"tackle","ppUps":0}],"agony":${mobClass === 'boss'},"class":"${mobClass}"}`,
  )
  .join(',')
const LOOK = '{"icon":{"kind":"pokemon","species":"sparkmouse"},"cutscenes":["pokewood-16"],"scene":"forest"}'
/** A campaign of version 4: its look, three versions of its rules, the character it keeps and an encounter. */
const CAMPAIGN_4 = `{"kind":"denborn.campaign","schemaVersion":4,"id":"campaign-0001","revision":6,"dataPackVersion":"test-pack","name":"Test","look":${LOOK},"rulesHistory":[${RULES_SOME_ROLES},${RULES_NO_ROLE},${RULES_EVERY_ROLE}],"characters":[${CHARACTER_8}],"encounters":[{"id":"encounter-0001","name":"The gate","enemies":[${ENEMIES}],"bag":[{"item":"potion","quantity":2}],"scene":{"background":"forest","hour":12}}]}`

/** Rules of that day as they are read now (decision 630): the same, their objects kept, with classes in their roles' place. */
function withClasses(text: string, classes: readonly string[]): Record<string, unknown> {
  const rules = parsed(text)
  delete rules.roles
  return { ...rules, classes }
}

describe('what the app wrote before the classes', () => {
  // A character made before the classes has none (decision 629).
  const character = { ...parsed(CHARACTER_8), schemaVersion: CHARACTER_SCHEMA_VERSION }
  // Of its four roles the Lifekeeper and the Bastion are classes, the Berserker and the Gambler wait; the Brawler and the Fighter are new.
  const someRoles = withClasses(RULES_SOME_ROLES, ['lifekeeper', 'bastion', 'brawler', 'fighter'])
  // With every role off, every class is off.
  const noRole = withClasses(RULES_NO_ROLE, [])
  const everyRole = withClasses(RULES_EVERY_ROLE, ['lifekeeper', 'bastion', 'warden', 'striker', 'brawler', 'fighter', 'arcanist'])

  it('a creation code is read as the campaign, the look and the rules it carried, its roles become the classes it has on', () => {
    const invitation = { campaign: { id: 'campaign-0001', name: 'Test' }, dataPackVersion: 'test-pack', rules: everyRole, look: parsed(LOOK) }
    expect(decodeCreationCode(CREATION_CODE_4, testPack.species)).toEqual({ ok: true, value: invitation })
    expect(decodeCreationCode(CREATION_CODE_4_QR, testPack.species)).toEqual({ ok: true, value: invitation })
  })

  it('a campaign is read with its look, every version of its rules under the same number, the character it keeps, and its enemies’ classes as their ranks', () => {
    const before = parsed(CAMPAIGN_4)
    const [encounter] = before.encounters as { enemies: Record<string, unknown>[] }[]
    const ranked = { ...encounter, enemies: encounter?.enemies.map(({ class: rank, ...enemy }) => ({ ...enemy, rank })) }
    const read = readCampaign(before)
    expect(read).toEqual({ ok: true, value: { ...before, schemaVersion: CAMPAIGN_SCHEMA_VERSION, rulesHistory: [someRoles, noRole, everyRole], characters: [character], encounters: [ranked] } })
    expect(read.ok && read.value.encounters[0]?.enemies.map((enemy) => enemy.rank)).toEqual(['minion', 'elite', 'boss'])
  })

  it("a character's file is read with the rules it was made under, and without a class", () => {
    const read = readCharacter(parsed(CHARACTER_8_FILE))
    expect(read).toEqual({ ok: true, value: { ...character, rules: someRoles } })
    expect(read.ok && read.value.class).toBeUndefined()
  })

  it('a character code is read as the character it carried, without a class', () => {
    expect(decodeCharacterCode(CHARACTER_CODE)).toEqual({ ok: true, value: character })
  })

  it('a character that knew a role’s move its species cannot learn no longer passes its check (decision 629)', () => {
    // Volt as it was, with a move a role opened to every Pokémon: no class opens it to a character that has none.
    const knowing = { ...parsed(CHARACTER_8), moves: [{ id: 'shared', ppUps: 0, pp: 10 }] }
    const unlearnt = { ...testPack, species: { ...testPack.species, sparkmouse: { ...testPack.species.sparkmouse, learnset: [{ move: 'tackle', level: 1 }] } } } as typeof testPack
    const read = readCharacter(knowing)
    expect(read.ok && openCharacter(read.value, campaignRules.parse(someRoles), unlearnt)).toEqual({ ok: false, reason: 'character-invalid', problems: [{ kind: 'move-not-eligible', move: 'shared' }] })
  })
})
