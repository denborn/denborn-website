import { describe, expect, it } from 'vitest'
import { MarshalError, type RubyArray, type RubyObject, type RubyString, readMarshal, rubyText } from './marshal.ts'
import { marshal as m } from './test-marshal.ts'

describe('a Marshal file read as plain data', () => {
  it('reads only version 4.8', () => {
    expect(() => readMarshal(Uint8Array.from([4, 7, 0x30]))).toThrow(MarshalError)
    expect(readMarshal(m.file(m.nil()))).toBeNull()
  })

  it('reads every form of a packed integer', () => {
    for (const value of [0, 1, -1, 122, -123, 123, 255, 256, -124, -256, -257, 65_535, 65_536, -65_537, 2 ** 30 - 1, -(2 ** 30)]) {
      expect(readMarshal(m.file(m.int(value)))).toBe(value)
    }
  })

  it('reads true, false, floats in their text forms and bignums', () => {
    expect(readMarshal(m.file(m.array([m.raw('T'), m.raw('F')])))).toMatchObject({ items: [true, false] })
    expect(readMarshal(m.file(m.float('1.5e-05')))).toBe(1.5e-5)
    expect(readMarshal(m.file(m.float('-inf')))).toBe(Number.NEGATIVE_INFINITY)
    expect(readMarshal(m.file(m.bignum(-(2n ** 40n))))).toBe(-(2n ** 40n))
  })

  it('reads a string with the encoding its instance variable gives', () => {
    const text = readMarshal(m.file(m.utf8('Fire Blast é'))) as RubyString
    expect(text.encoding).toBe('UTF-8')
    expect(rubyText(text)).toBe('Fire Blast é')
    const bytes = readMarshal(m.file(m.binary([0x41, 0xff]))) as RubyString
    expect(bytes.encoding).toBeUndefined()
    expect(rubyText(bytes)).toBe('Aÿ')
  })

  it('follows symbol links and object links to what they name', () => {
    const shared = m.utf8('shared')
    const read = readMarshal(m.file(m.array([m.symbol('a'), m.symbol('b'), m.symlink(1), shared, m.link(1)]))) as RubyArray
    expect(read.items.slice(0, 3)).toEqual([
      { kind: 'symbol', name: 'a' },
      { kind: 'symbol', name: 'b' },
      { kind: 'symbol', name: 'b' },
    ])
    // Object 0 is the array itself, object 1 the string: the link gives the same string back.
    expect(read.items[4]).toBe(read.items[3])
  })

  it('reads an object, an array of a class of its own with fields, and an object that wrote itself as bytes', () => {
    const color = m.userData('Color', [1, 2, 3, 4])
    const object = readMarshal(m.file(m.object('Timing', [['@frame', m.int(3)], ['@flashColor', color]]))) as RubyObject
    expect(object.className).toBe('Timing')
    expect(object.ivars.get('@frame')).toBe(3)
    expect(object.ivars.get('@flashColor')).toEqual({ kind: 'user', className: 'Color', bytes: Uint8Array.from([1, 2, 3, 4]) })
    const list = readMarshal(m.file(m.withIvars(m.userClass('Animations', m.array([])), [['@array', m.array([m.int(7)])]]))) as RubyArray
    expect(list.className).toBe('Animations')
    expect(list.items).toEqual([])
    expect(list.ivars?.get('@array')).toMatchObject({ kind: 'array', items: [7] })
  })

  it('gives an object written as bytes its place in the table after its bytes', () => {
    // Object 0 is the array, 1 the bytes object, 2 the string after it.
    const read = readMarshal(m.file(m.array([m.userData('Color', [9]), m.utf8('after'), m.link(1), m.link(2)]))) as RubyArray
    expect(read.items[2]).toBe(read.items[0])
    expect(read.items[3]).toBe(read.items[1])
  })

  it('reads hashes, with and without the value they give for a missing key', () => {
    expect(readMarshal(m.file(m.hash([[m.symbol('k'), m.int(1)]])))).toMatchObject({ kind: 'hash', entries: [[{ name: 'k' }, 1]] })
    expect(readMarshal(m.file(m.hash([], m.int(0))))).toMatchObject({ kind: 'hash', entries: [], fallback: 0 })
  })

  it('stops on what would need Ruby code to be read', () => {
    for (const type of ['U', 'd', 'e']) expect(() => readMarshal(m.file(m.raw(type)))).toThrow(MarshalError)
    expect(() => readMarshal(m.file(m.raw('X')))).toThrow(/unknown type byte/)
  })

  it('stops on a file cut short, a length beyond its end, a link to nothing and bytes left over', () => {
    const whole = m.file(m.utf8('cut short'))
    expect(() => readMarshal(whole.slice(0, whole.length - 3))).toThrow(MarshalError)
    expect(() => readMarshal(m.file(m.raw('[', m.long(1000))))).toThrow(/a length of 1000/)
    expect(() => readMarshal(m.file(m.link(5)))).toThrow(/never met/)
    expect(() => readMarshal(m.file(m.symlink(0)))).toThrow(/never met/)
    expect(() => readMarshal(Uint8Array.from([...m.file(m.nil()), 0x30]))).toThrow(/left after/)
  })

  it('stops on values nested deeper than any animation file', () => {
    let deep = m.nil()
    for (let i = 0; i < 80; i++) deep = m.array([deep])
    expect(() => readMarshal(m.file(deep))).toThrow(/nested deeper/)
  })
})
