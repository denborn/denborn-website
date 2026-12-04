import { describe, expect, it } from 'vitest'
import { cellsInSheet, iconIndexes } from './icon-index.ts'

describe("Showdown's table of icon cells, read as text", () => {
  it('reads each entry, a number or a sum of two', () => {
    const source = 'exports.X={a:1};\nBattlePokemonIconIndexes = {\n\tegg: 1032 + 1,\n\tvanealola: 1156, // a comment\n\tvanewash:1084\n};\nOther={zz: 9}'
    expect([...iconIndexes(source)]).toEqual([
      ['egg', 1033],
      ['vanealola', 1156],
      ['vanewash', 1084],
    ])
  })

  it('stops when the file has no such table', () => {
    expect(() => iconIndexes('nothing here')).toThrow()
  })

  it('counts the cells of a sheet by its height, twelve to a row of 30 pixels', () => {
    expect(cellsInSheet(4110)).toBe(1644)
    expect(cellsInSheet(29)).toBe(0)
  })
})
