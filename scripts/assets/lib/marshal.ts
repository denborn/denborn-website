/**
 * Ruby's Marshal format, version 4.8, read as plain data. The fan project's
 * animations come as one such file (decision 438); it is read here byte by
 * byte, and nothing of it is run: no class it names is looked up, no method
 * of one is called. What would need Ruby code to be understood (an object
 * that loads itself with `marshal_load`, a C object's data, a module mixed
 * into an object) stops the reading, as does anything malformed.
 *
 * The format is Ruby's own (doc/language/marshal.rdoc, and marshal.c, which
 * says which values take a place in the table that `@` links point into).
 */

/** A string: its bytes, and the encoding its `E` or `encoding` instance variable gave it, if any. */
export interface RubyString {
  kind: 'string'
  bytes: Uint8Array
  /** `UTF-8` for `E` true, `US-ASCII` for `E` false, the name given by `encoding`, or nothing: bytes only. */
  encoding?: string
  /** Set when the string belongs to a class of its own (`C`). */
  className?: string
  ivars?: Map<string, RubyValue>
}

export interface RubySymbol {
  kind: 'symbol'
  name: string
}

export interface RubyArray {
  kind: 'array'
  items: RubyValue[]
  /** Set when the array belongs to a class of its own (`C`), as `PBAnimations` does. */
  className?: string
  ivars?: Map<string, RubyValue>
}

export interface RubyHash {
  kind: 'hash'
  entries: [RubyValue, RubyValue][]
  /** The value a hash gives for a key it lacks, when it was written with one (`}`). */
  fallback?: RubyValue
  className?: string
  ivars?: Map<string, RubyValue>
}

/** An ordinary object (`o`): its class's name and its instance variables, names with their `@`. */
export interface RubyObject {
  kind: 'object'
  className: string
  ivars: Map<string, RubyValue>
}

/** An object that wrote itself as bytes (`u`, its class's `_dump`): the bytes, unread. */
export interface RubyUserData {
  kind: 'user'
  className: string
  bytes: Uint8Array
}

export interface RubyStruct {
  kind: 'struct'
  className: string
  members: Map<string, RubyValue>
}

export interface RubyRegexp {
  kind: 'regexp'
  source: Uint8Array
  options: number
}

/** A class or a module named (`c`, `m`, `M`): only its name. */
export interface RubyClassName {
  kind: 'class' | 'module'
  name: string
}

export type RubyValue =
  | null
  | boolean
  | number
  | bigint
  | RubyString
  | RubySymbol
  | RubyArray
  | RubyHash
  | RubyObject
  | RubyUserData
  | RubyStruct
  | RubyRegexp
  | RubyClassName

/** How deep values may nest. The animations nest five deep; anything far deeper is not that file. */
const MAX_DEPTH = 64

/** Why a reading stopped, with where in the bytes. */
export class MarshalError extends Error {
  constructor(message: string, at: number) {
    super(`${message} (at byte ${at})`)
    this.name = 'MarshalError'
  }
}

/** Reads one value written by Ruby's `Marshal.dump`, with nothing left after it. */
export function readMarshal(bytes: Uint8Array): RubyValue {
  const reader = new Reader(bytes)
  const major = reader.byte()
  const minor = reader.byte()
  if (major !== 4 || minor !== 8) throw new MarshalError(`version ${major}.${minor}, not 4.8`, 0)
  const value = reader.value(0)
  if (reader.at !== bytes.length) throw new MarshalError(`${bytes.length - reader.at} bytes left after the value`, reader.at)
  return value
}

/** The text of a string read from the file, as its encoding says; bytes with no encoding are read as Latin-1, one character a byte. */
export function rubyText(value: RubyString): string {
  const utf8 = value.encoding === 'UTF-8' || value.encoding === 'US-ASCII'
  return new TextDecoder(utf8 ? 'utf-8' : 'latin1', { fatal: utf8 }).decode(value.bytes)
}

class Reader {
  at = 0
  /** The symbols met so far, in order: what a `;` link points to. */
  private readonly symbols: string[] = []
  /** The values that take a place in the object table, in order: what an `@` link points to. */
  private readonly objects: RubyValue[] = []

  private readonly bytes: Uint8Array

  constructor(bytes: Uint8Array) {
    this.bytes = bytes
  }

  byte(): number {
    const byte = this.bytes[this.at]
    if (byte === undefined) throw new MarshalError('the file ends in the middle of a value', this.at)
    this.at += 1
    return byte
  }

  /** Ruby's packed integer (`w_long`): small ones in one byte, others in up to four bytes after a count. */
  long(): number {
    const first = this.byte()
    const c = first > 127 ? first - 256 : first
    if (c === 0) return 0
    if (c > 4) return c - 5
    if (c < -4) return c + 5
    const count = Math.abs(c)
    let unsigned = 0
    for (let i = 0; i < count; i++) unsigned += this.byte() * 2 ** (8 * i)
    return c > 0 ? unsigned : unsigned - 2 ** (8 * count)
  }

  /** A length, which can be no more than the bytes left: each thing it counts takes one at least. */
  length(): number {
    const start = this.at
    const length = this.long()
    if (length < 0 || length > this.bytes.length - this.at) throw new MarshalError(`a length of ${length}`, start)
    return length
  }

  chunk(): Uint8Array {
    const length = this.length()
    const chunk = this.bytes.slice(this.at, this.at + length)
    this.at += length
    return chunk
  }

  /** A symbol, possibly with its encoding (`I`), or a link to one met before. */
  symbol(depth: number): string {
    const start = this.at
    const type = String.fromCharCode(this.byte())
    if (type === ';') {
      const index = this.long()
      const name = this.symbols[index]
      if (name === undefined) throw new MarshalError(`a link to symbol ${index}, never met`, start)
      return name
    }
    if (type === ':') return this.newSymbol()
    if (type === 'I' && this.bytes[this.at] === ':'.charCodeAt(0)) {
      this.at += 1
      const name = this.newSymbol()
      this.ivars(depth)
      return name
    }
    throw new MarshalError(`a symbol was expected, not "${type}"`, start)
  }

  private newSymbol(): string {
    const name = new TextDecoder('utf-8', { fatal: true }).decode(this.chunk())
    this.symbols.push(name)
    return name
  }

  /** Instance variables after an `I`, or after an object's class: a count, then each name and value. */
  ivars(depth: number): Map<string, RubyValue> {
    const ivars = new Map<string, RubyValue>()
    const count = this.length()
    for (let i = 0; i < count; i++) {
      const name = this.symbol(depth)
      ivars.set(name, this.value(depth + 1))
    }
    return ivars
  }

  /** Puts a value in the object table and gives it back. */
  private entry<T extends RubyValue>(value: T): T {
    this.objects.push(value)
    return value
  }

  value(depth: number): RubyValue {
    if (depth > MAX_DEPTH) throw new MarshalError(`values nested deeper than ${MAX_DEPTH}`, this.at)
    const start = this.at
    const type = String.fromCharCode(this.byte())
    switch (type) {
      case '0':
        return null
      case 'T':
        return true
      case 'F':
        return false
      case 'i':
        return this.long()
      case ':':
        return { kind: 'symbol', name: this.newSymbol() }
      case ';': {
        this.at = start
        return { kind: 'symbol', name: this.symbol(depth) }
      }
      case '@': {
        const index = this.long()
        if (index >= this.objects.length) throw new MarshalError(`a link to object ${index}, never met`, start)
        return this.objects[index] ?? null
      }
      case 'I':
        return this.withIvars(depth)
      case 'C': {
        const className = this.symbol(depth)
        const inner = this.value(depth + 1)
        if (inner === null || typeof inner !== 'object' || (inner.kind !== 'string' && inner.kind !== 'array' && inner.kind !== 'hash')) {
          throw new MarshalError(`class ${className} wraps what is not a string, an array or a hash`, start)
        }
        inner.className = className
        return inner
      }
      case '"':
        return this.entry<RubyString>({ kind: 'string', bytes: this.chunk() })
      case 'f':
        return this.entry(floatOf(new TextDecoder('latin1').decode(this.chunk()), start))
      case 'l': {
        const sign = String.fromCharCode(this.byte())
        if (sign !== '+' && sign !== '-') throw new MarshalError(`a bignum's sign "${sign}"`, start)
        const words = this.length()
        if (words * 2 > this.bytes.length - this.at) throw new MarshalError(`a bignum of ${words} words`, start)
        let magnitude = 0n
        for (let i = 0; i < words * 2; i++) magnitude += BigInt(this.byte()) << BigInt(8 * i)
        return this.entry(sign === '-' ? -magnitude : magnitude)
      }
      case '[': {
        const count = this.length()
        const array = this.entry<RubyArray>({ kind: 'array', items: [] })
        for (let i = 0; i < count; i++) array.items.push(this.value(depth + 1))
        return array
      }
      case '{':
      case '}': {
        const count = this.length()
        const hash = this.entry<RubyHash>({ kind: 'hash', entries: [] })
        for (let i = 0; i < count; i++) hash.entries.push([this.value(depth + 1), this.value(depth + 1)])
        if (type === '}') hash.fallback = this.value(depth + 1)
        return hash
      }
      case 'o': {
        const object = this.entry<RubyObject>({ kind: 'object', className: '', ivars: new Map() })
        object.className = this.symbol(depth)
        object.ivars = this.ivars(depth)
        return object
      }
      case 'S': {
        const struct = this.entry<RubyStruct>({ kind: 'struct', className: '', members: new Map() })
        struct.className = this.symbol(depth)
        struct.members = this.ivars(depth)
        return struct
      }
      case 'u': {
        const className = this.symbol(depth)
        // Its place in the table comes after its bytes, as Ruby gives it one once `_load` has run.
        return this.entry<RubyUserData>({ kind: 'user', className, bytes: this.chunk() })
      }
      case '/': {
        const source = this.chunk()
        return this.entry<RubyRegexp>({ kind: 'regexp', source, options: this.byte() })
      }
      case 'c':
        return this.entry<RubyClassName>({ kind: 'class', name: new TextDecoder('utf-8', { fatal: true }).decode(this.chunk()) })
      case 'm':
      case 'M':
        return this.entry<RubyClassName>({ kind: 'module', name: new TextDecoder('utf-8', { fatal: true }).decode(this.chunk()) })
      case 'U':
        throw new MarshalError('an object that loads itself (marshal_load) needs Ruby to be read', start)
      case 'd':
        throw new MarshalError("a C object's data needs Ruby to be read", start)
      case 'e':
        throw new MarshalError('a module mixed into an object needs Ruby to be read', start)
      default:
        throw new MarshalError(`unknown type byte "${type}" (${type.charCodeAt(0)})`, start)
    }
  }

  /** A value followed by its instance variables (`I`): a string's encoding, or a class's own fields on an array. */
  private withIvars(depth: number): RubyValue {
    const start = this.at
    const inner = this.value(depth + 1)
    const ivars = this.ivars(depth)
    // A symbol's only instance variable is its encoding; its name was read as UTF-8 already.
    if (inner !== null && typeof inner === 'object' && inner.kind === 'symbol') return inner
    if (inner === null || typeof inner !== 'object' || inner.kind === 'class' || inner.kind === 'module') {
      throw new MarshalError('instance variables on a value that cannot carry them', start)
    }
    if (inner.kind === 'string') {
      const e = ivars.get('E')
      const named = ivars.get('encoding')
      if (e === true) inner.encoding = 'UTF-8'
      else if (e === false) inner.encoding = 'US-ASCII'
      else if (named !== null && typeof named === 'object' && named.kind === 'string') inner.encoding = new TextDecoder('latin1').decode(named.bytes)
      ivars.delete('E')
      ivars.delete('encoding')
    }
    if (ivars.size === 0) return inner
    if (inner.kind === 'string' || inner.kind === 'array' || inner.kind === 'hash') inner.ivars = ivars
    else if (inner.kind === 'object') for (const [name, value] of ivars) inner.ivars.set(name, value)
    else throw new MarshalError(`instance variables on a ${inner.kind}`, start)
    return inner
  }
}

/** Ruby writes a float as its shortest text: digits, or `inf`, `-inf`, `nan`. */
function floatOf(text: string, at: number): number {
  if (text === 'inf') return Number.POSITIVE_INFINITY
  if (text === '-inf') return Number.NEGATIVE_INFINITY
  if (text === 'nan') return Number.NaN
  const value = Number(text)
  if (text === '' || Number.isNaN(value)) throw new MarshalError(`a float written "${text}"`, at)
  return value
}
