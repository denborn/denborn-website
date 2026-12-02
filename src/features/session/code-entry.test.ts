import { describe, expect, it } from 'vitest'
import { ROOM_CODE_LENGTH, joinLink, makeRoomCode } from '../../shared/protocol/room-code.ts'
import { cellsOf, isFull, typedCode } from './code-entry.ts'

const code = makeRoomCode(new Uint8Array([3, 9, 14, 21, 27]))

describe('the code typed on the join screen', () => {
  it('keeps letters and digits in capitals, as many as there are cells', () => {
    expect(typedCode('ab-c 2')).toBe('ABC2')
    expect(typedCode('abcdefghij')).toHaveLength(ROOM_CODE_LENGTH)
    expect(typedCode('')).toBe('')
  })

  it('takes the code out of a join link pasted whole, and a code pasted with spaces round it', () => {
    expect(typedCode(joinLink(code, 'https://denborn.example'))).toBe(code)
    expect(typedCode(`  ${code.toLowerCase()} `)).toBe(code)
  })

  it('takes what follows the “#” of a link whose code is mistyped, not the letters of its address', () => {
    const wrong = `${code.slice(0, -1)}${code.endsWith('2') ? '3' : '2'}`
    expect(typedCode(`https://denborn.example/#DNJ1.${wrong}`)).toBe(wrong)
  })

  it('lays what was typed in the cells, one symbol each, the rest empty', () => {
    expect(cellsOf('AB')).toEqual(['A', 'B', '', '', '', ''])
    expect(cellsOf(code).join('')).toBe(code)
  })

  it('is full once every cell holds a symbol', () => {
    expect(isFull(code)).toBe(true)
    expect(isFull(code.slice(1))).toBe(false)
  })
})
