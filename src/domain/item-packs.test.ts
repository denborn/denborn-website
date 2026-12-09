import { describe, expect, it } from 'vitest'
import { ROLES, ROLE_IDS, rolePackItems } from '../game-rules/roles'
import { CAMPAIGN_ITEM_QUANTITY_MAX } from '../shared/schema/rules'
import { packOffered, packsOffered, startingItems, startingSets } from './item-packs'
import { testRules } from './test-pack'

const objects = [
  { item: 'potion', quantity: 2 },
  { item: 'rope', quantity: 1 },
]

describe('what a new character starts with (decisions 310, 578 and 580)', () => {
  it('is offered as one pack for each role that is on, each with the campaign’s objects', () => {
    const offered = packsOffered(testRules({ roles: ['bastion', 'gambler'], items: objects }))
    expect(offered.map((pack) => [pack.id, pack.role, pack.held])).toEqual([
      ['role:bastion', 'bastion', ROLES.bastion.held],
      ['role:gambler', 'gambler', ROLES.gambler.held],
    ])
    for (const pack of offered) {
      expect(pack.items).toEqual(expect.arrayContaining([{ item: 'rope', quantity: 1 }, { item: pack.held, quantity: 1 }]))
    }
  })

  it('counts once an item its role and its campaign both give', () => {
    const [item] = ROLES.bastion.bag
    if (!item) throw new Error('The Bastion’s pack has nothing but its held item')
    const pack = packOffered(testRules({ roles: ['bastion'], items: [{ item: item.item, quantity: 4 }] }), 'role:bastion')
    expect(pack?.items.filter((stack) => stack.item === item.item)).toEqual([{ item: item.item, quantity: item.quantity + 4 }])
  })

  it('is nothing until a pack is taken, where packs are offered', () => {
    const rules = testRules({ roles: ['bastion'], items: objects })
    expect(startingItems(rules, undefined)).toBeUndefined()
    expect(startingItems(rules, 'role:gambler')).toBeUndefined()
    expect(startingItems(rules, 'role:bastion')).toEqual(packOffered(rules, 'role:bastion')?.items)
  })

  it('is the campaign’s objects alone where no role is on, whatever pack was taken before', () => {
    const rules = testRules({ roles: [], items: objects })
    expect(packsOffered(rules)).toEqual([])
    expect(startingItems(rules, undefined)).toEqual(objects)
    expect(startingItems(rules, 'role:bastion')).toEqual(objects)
    expect(startingSets(rules)).toEqual([objects])
  })

  it('may be nothing at all', () => {
    expect(startingSets(testRules({ roles: [], items: [] }))).toEqual([[]])
  })

  it('always fits a Bag’s count: the most a campaign gives of an item, with any role’s own', () => {
    for (const role of ROLE_IDS) {
      for (const stack of rolePackItems(ROLES[role])) {
        const pack = packOffered(testRules({ roles: [role], items: [{ item: stack.item, quantity: CAMPAIGN_ITEM_QUANTITY_MAX }] }), `role:${role}`)
        expect(pack?.items.every((given) => given.quantity <= 999)).toBe(true)
      }
    }
  })
})
