import { describe, expect, it } from 'vitest'
import { CLASSES, CLASS_IDS, classItems } from '../game-rules/classes'
import { CAMPAIGN_ITEM_QUANTITY_MAX } from '../shared/schema/rules'
import { startingItems, suggestedHeld } from './starting-items'
import { testRules } from './test-pack'

const objects = [
  { item: 'potion', quantity: 2 },
  { item: 'rope', quantity: 1 },
]

describe('what a new character starts with (decisions 578, 580 and 662)', () => {
  it('is what its class gives, then the campaign’s objects', () => {
    for (const id of CLASS_IDS) {
      const received = startingItems(testRules({ items: [{ item: 'rope', quantity: 1 }] }), id)
      expect(received, id).toEqual([...classItems(id), { item: 'rope', quantity: 1 }])
    }
  })

  it('counts once an item its class and its campaign both give', () => {
    for (const id of CLASS_IDS) {
      const [given] = CLASSES[id].bag
      if (!given) throw new Error(`The ${id} gives nothing but the item it suggests held`)
      const received = startingItems(testRules({ items: [{ item: given.item, quantity: 4 }] }), id)
      expect(received.filter((stack) => stack.item === given.item), id).toEqual([{ item: given.item, quantity: given.quantity + 4 }])
    }
  })

  it('is the campaign’s objects alone for a character without a class', () => {
    expect(startingItems(testRules({ items: objects }), undefined)).toEqual(objects)
    expect(startingItems(testRules({ items: [] }), undefined)).toEqual([])
  })

  it('comes with the item its class suggests holding, which is one of those it gives', () => {
    expect(suggestedHeld(undefined)).toBeUndefined()
    for (const id of CLASS_IDS) {
      const held = suggestedHeld(id)
      expect(startingItems(testRules({ items: [] }), id).map((stack) => stack.item), id).toContain(held)
    }
  })

  it('always fits a Bag’s count: the most a campaign gives of an item, with any class’s own', () => {
    for (const id of CLASS_IDS) {
      for (const stack of classItems(id)) {
        const received = startingItems(testRules({ items: [{ item: stack.item, quantity: CAMPAIGN_ITEM_QUANTITY_MAX }] }), id)
        expect(received.every((given) => given.quantity <= 999), id).toBe(true)
      }
    }
  })
})
