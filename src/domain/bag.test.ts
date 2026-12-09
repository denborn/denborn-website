import { describe, expect, it } from 'vitest'
import { withCount } from './bag'

describe('items counted one kind at a time, as a game master sets them', () => {
  const two = [
    { item: 'potion', quantity: 3 },
    { item: 'berry', quantity: 1 },
  ]

  it('adds a kind after the others', () => {
    expect(withCount(two, 'rope', 2)).toEqual([...two, { item: 'rope', quantity: 2 }])
  })

  it('changes how many of a kind there are, in its place', () => {
    expect(withCount(two, 'potion', 9)).toEqual([{ item: 'potion', quantity: 9 }, two[1]])
  })

  it('takes a kind out when none of it is left', () => {
    expect(withCount(two, 'potion', 0)).toEqual([two[1]])
    expect(withCount(two, 'rope', 0)).toEqual(two)
  })

  it('leaves the stacks given as they were', () => {
    const before = structuredClone(two)
    withCount(two, 'potion', 0)
    expect(two).toEqual(before)
  })
})
