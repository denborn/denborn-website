/**
 * A small writer of Ruby's Marshal format, for the tests of the reader and of
 * what is read from it: each test builds the few bytes it needs. Nothing here
 * comes from a real file.
 */

type Bytes = number[]

const ascii = (text: string): Bytes => Array.from(text, (letter) => letter.charCodeAt(0))
const utf8Bytes = (text: string): Bytes => [...new TextEncoder().encode(text)]

/** Ruby's packed integer, as `w_long` writes it. */
function long(value: number): Bytes {
  if (value === 0) return [0]
  if (value > 0 && value < 123) return [value + 5]
  if (value < 0 && value > -124) return [(value - 5) & 0xff]
  const bytes: Bytes = []
  let rest = value
  for (let i = 0; i < 4; i++) {
    bytes.push(rest & 0xff)
    rest >>= 8
    if (rest === 0 && value > 0) break
    if (rest === -1 && value < 0) break
  }
  return [(value > 0 ? bytes.length : -bytes.length) & 0xff, ...bytes]
}

const chunk = (bytes: Bytes): Bytes => [...long(bytes.length), ...bytes]
type Pair = readonly [string, Bytes]
const ivarList = (ivars: readonly Pair[]): Bytes => [...long(ivars.length), ...ivars.flatMap(([name, value]) => [...symbol(name), ...value])]
const symbol = (name: string): Bytes => [...ascii(':'), ...chunk(utf8Bytes(name))]

export const marshal = {
  file: (value: Bytes): Uint8Array => Uint8Array.from([4, 8, ...value]),
  /** Bytes as they are, the first given as a type letter. */
  raw: (type: string, ...rest: Bytes[]): Bytes => [...ascii(type), ...rest.flat()],
  long,
  nil: (): Bytes => ascii('0'),
  int: (value: number): Bytes => [...ascii('i'), ...long(value)],
  float: (text: string): Bytes => [...ascii('f'), ...chunk(ascii(text))],
  bignum: (value: bigint): Bytes => {
    const magnitude = value < 0n ? -value : value
    const bytes: Bytes = []
    for (let rest = magnitude; rest > 0n; rest >>= 8n) bytes.push(Number(rest & 0xffn))
    if (bytes.length % 2 === 1) bytes.push(0)
    return [...ascii('l'), ...ascii(value < 0n ? '-' : '+'), ...long(bytes.length / 2), ...bytes]
  },
  symbol,
  symlink: (index: number): Bytes => [...ascii(';'), ...long(index)],
  link: (index: number): Bytes => [...ascii('@'), ...long(index)],
  /** A UTF-8 string, as Ruby writes one: wrapped with its `E` set to true. */
  utf8: (text: string): Bytes => [...ascii('I"'), ...chunk(utf8Bytes(text)), ...ivarList([['E', ascii('T')]])],
  binary: (bytes: Bytes): Bytes => [...ascii('"'), ...chunk(bytes)],
  array: (items: readonly Bytes[]): Bytes => [...ascii('['), ...long(items.length), ...items.flat()],
  hash: (entries: readonly (readonly [Bytes, Bytes])[], fallback?: Bytes): Bytes => [
    ...ascii(fallback ? '}' : '{'),
    ...long(entries.length),
    ...entries.flatMap(([key, value]) => [...key, ...value]),
    ...(fallback ?? []),
  ],
  object: (className: string, ivars: readonly Pair[]): Bytes => [...ascii('o'), ...symbol(className), ...ivarList(ivars)],
  userData: (className: string, bytes: Bytes): Bytes => [...ascii('u'), ...symbol(className), ...chunk(bytes)],
  userClass: (className: string, value: Bytes): Bytes => [...ascii('C'), ...symbol(className), ...value],
  withIvars: (value: Bytes, ivars: readonly Pair[]): Bytes => [...ascii('I'), ...value, ...ivarList(ivars)],
  /** RGSS's Color as its `_dump` writes it: four doubles, little-endian. */
  color: (red: number, green: number, blue: number, alpha: number): Bytes => {
    const view = new DataView(new ArrayBuffer(32))
    ;[red, green, blue, alpha].forEach((value, i) => view.setFloat64(i * 8, value, true))
    return [...ascii('u'), ...symbol('Color'), ...chunk([...new Uint8Array(view.buffer)])]
  },
}
