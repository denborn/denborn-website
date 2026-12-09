import { describe, expect, it } from 'vitest'
import { newcomer, testPack, testRules } from '../../domain/test-pack'
import { CLASS_IDS } from '../../game-rules/classes'
import type { CharacterDocument } from '../schema/character'
import { ROLES_BEFORE } from '../schema/rules'
import { type Invitation, decodeCharacterCode, decodeCreationCode, encodeCharacterCode, encodeCreationCode, qrForm } from './codes'
import { pack, unpack } from './packing'

const invite: Invitation = { campaign: { id: 'campaign-0001', name: 'Les Égarés' }, dataPackVersion: 'test-pack', rules: testRules() }
const species = testPack.species

describe('a creation code', () => {
  it('carries a campaign and its rules to another device', () => {
    expect(decodeCreationCode(encodeCreationCode(invite, species), species)).toEqual({ ok: true, value: invite })
  })

  it('carries every rule, whatever was chosen', () => {
    const other: Invitation = {
      ...invite,
      rules: testRules({ version: 7, species: ['stonegolem'], startingLevel: 100, startingMoney: 9_999_999, natures: 'neutral', moveAccess: 'level-up-tm-tutor-egg', items: [], forms: 'offered' }),
    }
    expect(decodeCreationCode(encodeCreationCode(other, species), species)).toEqual({ ok: true, value: other })
  })

  it('carries the classes on and the objects the campaign gives (decisions 578 and 625)', () => {
    const given: Invitation = { ...invite, rules: testRules({ classes: ['lifekeeper', 'warden', 'arcanist'], items: [{ item: 'rope', quantity: 99 }, { item: 'potion', quantity: 1 }] }) }
    expect(decodeCreationCode(encodeCreationCode(given, species), species)).toEqual({ ok: true, value: given })
    const every: Invitation = { ...invite, rules: testRules({ classes: [...CLASS_IDS] }) }
    expect(decodeCreationCode(encodeCreationCode(every, species), species)).toEqual({ ok: true, value: every })
  })

  it('naming a class this app does not know is refused as damaged', () => {
    const [dataPackVersion, id, name, rules, look] = unpack(encodeCreationCode(invite, species).replace(/^dnr\d+\./, ''), 100_000) as unknown[]
    const unknown = [...(rules as unknown[]).slice(0, 12), 2 ** CLASS_IDS.length]
    expect(decodeCreationCode(`dnr5.${pack([dataPackVersion, id, name, unknown, look])}`, species)).toEqual({ ok: false, reason: 'damaged' })
  })

  it('carries the campaign’s look (decisions 573 and 594): each kind of icon, its cutscenes in their order or none, its place', () => {
    const looks: Invitation['look'][] = [
      { cutscenes: [], scene: 'forest' },
      { icon: { kind: 'item', item: 'potion' }, cutscenes: [], scene: 'damp-cave' },
      { icon: { kind: 'pokemon', species: 'sparkmouse' }, cutscenes: ['panel-07'], scene: 'city' },
      { icon: { kind: 'sprite', species: 'stonegolem' }, cutscenes: ['panel-12', 'panel-03', 'panel-20'], scene: 'forest' },
    ]
    for (const look of looks) {
      const dressed: Invitation = { ...invite, look }
      expect(decodeCreationCode(encodeCreationCode(dressed, species), species)).toEqual({ ok: true, value: dressed })
    }
  })

  it('is not refused for an icon, a cutscene or a place this app lacks: a look is only shown', () => {
    const dressed: Invitation = { ...invite, look: { icon: { kind: 'pokemon', species: 'newmon' }, cutscenes: ['a-panel-of-later'], scene: 'a-place-of-later' } }
    expect(decodeCreationCode(encodeCreationCode(dressed, species), species)).toEqual({ ok: true, value: dressed })
  })

  describe('made before the classes', () => {
    const objects = [{ item: 'rope', quantity: 2 }]
    // The fields as older formats had them: the roles on as a mask in their place (formats 2 to 4), and, to the third,
    // common moves, item packs and move groups in theirs, with no objects and no look.
    const roleMask = (roles: readonly (typeof ROLES_BEFORE)[number][]): number => roles.reduce((mask, role) => mask | (1 << ROLES_BEFORE.indexOf(role)), 0)
    const fields = (): unknown[] => unpack(encodeCreationCode({ ...invite, rules: testRules({ forms: 'offered', items: objects }) }, species).replace(/^dnr\d+\./, ''), 100_000) as unknown[]
    const older = (format: number, rulesFields: number, roles: readonly (typeof ROLES_BEFORE)[number][]): string => {
      const [dataPackVersion, id, name, rules] = fields()
      const before = [...(rules as unknown[]).slice(0, 12)]
      before[8] = roleMask(roles)
      if (format < 4) {
        before[6] = ['shared']
        before[7] = [['Explorer', [['potion', 3]]]]
        before[9] = [['Weather', ['kept']]]
      }
      return `dnr${format}.${pack([dataPackVersion, id, name, before.slice(0, rulesFields)])}`
    }
    // The Lifekeeper keeps its switch, the Gambler waits, and the classes that never were roles are on (decision 630).
    const roles = ['lifekeeper', 'gambler'] as const
    const classes = ['lifekeeper', 'brawler', 'fighter'] as const

    it('of the fourth format, keeps the objects it gave and has the classes its roles make', () => {
      expect(decodeCreationCode(older(4, 12, roles), species)).toEqual({ ok: true, value: { ...invite, rules: testRules({ classes: [...classes], forms: 'offered', items: objects }) } })
      expect(decodeCreationCode(older(4, 12, []), species)).toEqual({ ok: true, value: { ...invite, rules: testRules({ classes: [], forms: 'offered', items: objects }) } })
    })

    it('of the third format, gives no object and has no look, its common moves, item packs and move groups gone (decision 579)', () => {
      expect(decodeCreationCode(older(3, 11, roles), species)).toEqual({ ok: true, value: { ...invite, rules: testRules({ classes: [...classes], forms: 'offered', items: [] }) } })
    })

    it('of the second format, made before the rule on forms, lets forms change freely, as they did', () => {
      expect(decodeCreationCode(older(2, 10, roles), species)).toEqual({ ok: true, value: { ...invite, rules: testRules({ classes: [...classes], forms: 'free', items: [] }) } })
    })

    it('of the first format, made before roles, has no class on', () => {
      expect(decodeCreationCode(older(1, 8, []), species)).toEqual({ ok: true, value: { ...invite, rules: testRules({ classes: [], forms: 'free', items: [] }) } })
    })

    it('naming a role this app never knew is refused as damaged', () => {
      const [dataPackVersion, id, name, rules] = fields()
      const unknown = [...(rules as unknown[]).slice(0, 8), 2 ** 12, []]
      expect(decodeCreationCode(`dnr2.${pack([dataPackVersion, id, name, unknown])}`, species)).toEqual({ ok: false, reason: 'damaged' })
    })
  })

  it('is read from a whole link or with spaces around it, as a paste or a scan gives it', () => {
    const code = encodeCreationCode(invite, species)
    expect(decodeCreationCode(`https://denborn.example/#${code}`, species).ok).toBe(true)
    expect(decodeCreationCode(`  ${code}\n`, species).ok).toBe(true)
  })

  it('is not mistaken for a character code, nor the other way round', () => {
    expect(decodeCreationCode(encodeCharacterCode(newcomer()), species)).toEqual({ ok: false, reason: 'not-this-kind' })
    expect(decodeCharacterCode(encodeCreationCode(invite, species))).toEqual({ ok: false, reason: 'not-this-kind' })
    expect(decodeCreationCode('hello', species)).toEqual({ ok: false, reason: 'not-this-kind' })
  })

  it('made by a newer app is refused as such', () => {
    const newer = encodeCreationCode(invite, species).replace(/^dnr\d+\./, 'dnr9.')
    expect(decodeCreationCode(newer, species)).toEqual({ ok: false, reason: 'newer-version' })
  })

  it('cut short or altered is refused as damaged', () => {
    const code = encodeCreationCode(invite, species)
    expect(decodeCreationCode(code.slice(0, -6), species)).toEqual({ ok: false, reason: 'damaged' })
    expect(decodeCreationCode(`dnr1.${pack(['test-pack', 'campaign-0001', 'X', 'not rules'])}`, species)).toEqual({ ok: false, reason: 'damaged' })
    expect(decodeCreationCode(`dnr1.${pack({ not: 'a list' })}`, species)).toEqual({ ok: false, reason: 'damaged' })
  })

  it('whose rules break the format is refused, even well packed', () => {
    const fields = ['test-pack', 'campaign-0001', 'X', [1, 'BA', 101, 0, 0, 0, [], [['Pack', []]]]]
    // Starting level 101.
    expect(decodeCreationCode(`dnr1.${pack(fields)}`, species)).toEqual({ ok: false, reason: 'damaged' })
  })

  it('naming a species this app does not have says which number', () => {
    const wider = { ...species, newmon: { id: 'newmon', num: 40 } }
    const code = encodeCreationCode({ ...invite, rules: testRules({ species: ['sparkmouse', 'newmon'] }) }, wider)
    expect(decodeCreationCode(code, species)).toEqual({ ok: false, reason: 'unknown-species', number: 40 })
  })
})

describe('a character code', () => {
  const there = (character: CharacterDocument) => decodeCharacterCode(encodeCharacterCode(character))

  it('carries a whole character to another device', () => {
    expect(there(newcomer())).toEqual({ ok: true, value: newcomer() })
  })

  it.each([
    ['no nature and no held item', { nature: undefined, heldItem: undefined }],
    ['a status condition', { status: 'par' as const }],
    ['RIP, the status Rippling energy gives (decision 634)', { status: 'rip' as const }],
    ['a downed Pokémon and its stacks', { hp: 0, condition: { state: 'downed' as const, stacks: 2 } }],
    ['a dead Pokémon', { hp: 0, condition: { state: 'dead' as const } }],
    ['six moves, PP Ups and spent PP', { moves: ['tackle', 'spark', 'megabolt', 'tmwave', 'eggkick', 'shared'].map((id, index) => ({ id, ppUps: index % 4, pp: index })) }],
    ['a full bag and money', { bag: [{ item: 'potion', quantity: 999 }, { item: 'rope', quantity: 1 }], money: 123_456 }],
    ['a name with accents and punctuation', { nickname: "Éclair-2 d'Été." }],
    ['its play record', { createdOn: '2026-11-20', sessionSeconds: 12_345 }],
    ['the moves it sketched', { sketched: ['spark', 'megabolt'] }],
    ['its uses of the moves an evolution counts', { moveUses: [{ move: 'spark', uses: 12 }, { move: 'megabolt', uses: 999 }] }],
  ])('carries %s', (_, changes) => {
    const character = newcomer(changes)
    // Absent fields stay absent rather than become "undefined".
    expect(there(character)).toEqual({ ok: true, value: JSON.parse(JSON.stringify(character)) as CharacterDocument })
  })

  it('of the first format, made before the play record, carries none', () => {
    // The fields as the first format had them: the same, without the nine added since (the play record's two, the moves sketched, the uses counted, the form and its two counts, the G-Max Factor, the class).
    const latest = unpack(encodeCharacterCode(newcomer({ createdOn: '2026-11-20', sessionSeconds: 60 })).replace(/^dnc\d+\./, ''), 100_000) as unknown[]
    expect(decodeCharacterCode(`dnc1.${pack(latest.slice(0, -9))}`)).toEqual({ ok: true, value: newcomer() })
  })

  it('of the second format, made before Sketch kept what it copies, carries nothing sketched', () => {
    // The fields as the second format had them: the same, without the last seven.
    const latest = unpack(encodeCharacterCode(newcomer({ createdOn: '2026-11-20', sessionSeconds: 60, sketched: ['spark'] })).replace(/^dnc\d+\./, ''), 100_000) as unknown[]
    expect(decodeCharacterCode(`dnc2.${pack(latest.slice(0, -7))}`)).toEqual({ ok: true, value: newcomer({ createdOn: '2026-11-20', sessionSeconds: 60 }) })
  })

  it('of the third format, made before an evolution counted the uses of a move, carries none counted', () => {
    // The fields as the third format had them: the same, without the last six.
    const latest = unpack(encodeCharacterCode(newcomer({ sketched: ['spark'], moveUses: [{ move: 'spark', uses: 3 }] })).replace(/^dnc\d+\./, ''), 100_000) as unknown[]
    expect(decodeCharacterCode(`dnc3.${pack(latest.slice(0, -6))}`)).toEqual({ ok: true, value: newcomer({ sketched: ['spark'] }) })
  })

  it('of the fourth format, made before forms, carries no form and nothing the evolutions of forms count', () => {
    // The fields as the fourth format had them: the same, without the last five.
    const latest = unpack(encodeCharacterCode(newcomer({ moveUses: [{ move: 'spark', uses: 3 }], form: 'sparkmousenorth', critsInOneFight: 2, recoilTaken: 40 })).replace(/^dnc\d+\./, ''), 100_000) as unknown[]
    expect(decodeCharacterCode(`dnc4.${pack(latest.slice(0, -5))}`)).toEqual({ ok: true, value: newcomer({ moveUses: [{ move: 'spark', uses: 3 }] }) })
  })

  it('of the fifth format, made before the G-Max Factor, carries none', () => {
    const latest = unpack(encodeCharacterCode(newcomer({ form: 'sparkmousenorth', gigantamaxFactor: true })).replace(/^dnc\d+\./, ''), 100_000) as unknown[]
    expect(decodeCharacterCode(`dnc5.${pack(latest.slice(0, -2))}`)).toEqual({ ok: true, value: newcomer({ form: 'sparkmousenorth' }) })
  })

  it('of the sixth format, made before the classes, carries none (decision 629)', () => {
    const latest = unpack(encodeCharacterCode(newcomer({ gigantamaxFactor: true, class: 'striker' })).replace(/^dnc\d+\./, ''), 100_000) as unknown[]
    expect(decodeCharacterCode(`dnc6.${pack(latest.slice(0, -1))}`)).toEqual({ ok: true, value: newcomer({ gigantamaxFactor: true }) })
  })

  it('carries its class (decision 621), and refuses one this app does not know', () => {
    for (const id of CLASS_IDS) expect(there(newcomer({ class: id })), id).toEqual({ ok: true, value: newcomer({ class: id }) })
    const latest = unpack(encodeCharacterCode(newcomer({ class: 'striker' })).replace(/^dnc\d+\./, ''), 100_000) as unknown[]
    expect(decodeCharacterCode(`dnc7.${pack([...latest.slice(0, -1), 'berserker'])}`)).toEqual({ ok: false, reason: 'damaged' })
  })

  it('carries the G-Max Factor (decision 563)', () => {
    const factored = newcomer({ gigantamaxFactor: true })
    expect(decodeCharacterCode(encodeCharacterCode(factored))).toEqual({ ok: true, value: factored })
  })

  it('carries its form and what the evolutions of forms count (decisions 389, 428 and 430)', () => {
    const formed = newcomer({ form: 'sparkmousenorth', critsInOneFight: 2, recoilTaken: 40 })
    expect(decodeCharacterCode(encodeCharacterCode(formed))).toEqual({ ok: true, value: formed })
  })

  it('names its rules without carrying them, unlike a file', () => {
    const decoded = there({ ...newcomer(), rules: testRules() })
    expect(decoded.ok && decoded.value.rules).toBeUndefined()
    expect(decoded.ok && decoded.value.campaign).toEqual({ id: 'campaign-0001', name: 'Test', rulesVersion: 1 })
  })

  it('altered so that it breaks the format is refused', () => {
    const fields = JSON.parse(JSON.stringify([...Array<number>(24).fill(0)])) as unknown[]
    expect(decodeCharacterCode(`dnc1.${pack(fields)}`)).toEqual({ ok: false, reason: 'damaged' })
    expect(decodeCharacterCode(encodeCharacterCode(newcomer()).slice(0, -8))).toEqual({ ok: false, reason: 'damaged' })
  })
})

describe('a code in its QR form', () => {
  it('is in capitals and digits, and reads as the same code', () => {
    const code = encodeCharacterCode(newcomer())
    const forQr = qrForm(code)
    expect(forQr).toMatch(/^DNC\d\.[A-Z2-7]+$/)
    expect(decodeCharacterCode(forQr)).toEqual(decodeCharacterCode(code))
    expect(decodeCreationCode(qrForm(encodeCreationCode(invite, species)), species)).toEqual({ ok: true, value: invite })
  })

  it('can be a link to the app, which any camera can open, and still reads', () => {
    const link = qrForm(encodeCharacterCode(newcomer()), 'https://denborn.example')
    expect(link.startsWith('https://denborn.example/#DNC')).toBe(true)
    expect(decodeCharacterCode(link).ok).toBe(true)
  })

  it('damaged, is refused like any other', () => {
    expect(decodeCharacterCode(qrForm(encodeCharacterCode(newcomer())).slice(0, -8))).toEqual({ ok: false, reason: 'damaged' })
    expect(decodeCharacterCode('DNC1.not-base-32')).toEqual({ ok: false, reason: 'damaged' })
  })
})
