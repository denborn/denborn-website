/**
 * The DS's fixed-point arithmetic as Black and White's particle library uses
 * it (decision 483): numbers in 4096ths, angles in 65536ths of a turn, and
 * the library's random numbers. The rules are those of the B2W2
 * decompilation's NitroSDK (fuddlesworth/pokebw2 at commit 0d9be105:
 * `lib/nitro/include/nitro/fx.h`, `lib/nitro/src/fx/`, `lib/spl/src/spl_random.c`),
 * read and written anew; none of its code is taken.
 */

/** One, in 4096ths. */
export const ONE = 4096

export type Vec = [number, number, number]

/** A product in 4096ths, rounded (the SDK's FX_Mul). */
export const fxmul = (a: number, b: number): number => Math.floor((a * b + 2048) / 4096)

/** A product in 4096ths, truncated (the SDK's matrix products). */
export const fxmulDown = (a: number, b: number): number => Math.floor((a * b) / 4096)

/** C's integer division: towards zero. A division by zero gives 0: what the DS gives is not known. */
export const idiv = (a: number, b: number): number => (b === 0 ? 0 : Math.trunc(a / b))

/** The sine table: 4,096 entries, each round(4096 · sin(2πk / 4096)). */
const SINES = Array.from({ length: 4096 }, (_, k) => Math.round(4096 * Math.sin((2 * Math.PI * k) / 4096)))

/** The sine of a 16-bit angle, in 4096ths (FX_SinIdx). */
export const sinIdx = (angle: number): number => SINES[((angle % 65536) + 65536) % 65536 >> 4] ?? 0
/** The cosine of a 16-bit angle, in 4096ths (FX_CosIdx). */
export const cosIdx = (angle: number): number => sinIdx(angle + 16384)

/** An angle as the table's binary search gives it (FX_AcosIdx): the arc cosine of a 4096ths value, in 65536ths, 16k + 8. */
export function acosIdx(cosine: number): number {
  const clamped = Math.max(-ONE, Math.min(ONE, cosine))
  const k = Math.min(2047, Math.max(0, Math.round((Math.acos(clamped / ONE) / (2 * Math.PI)) * 4096)))
  return k * 16 + 8
}

/** A unit vector in 4096ths, rounded; the zero vector stays zero. */
export function normalize(v: Vec): Vec {
  const length = Math.hypot(v[0], v[1], v[2])
  if (length === 0) return [0, 0, 0]
  return [Math.round((v[0] / length) * ONE), Math.round((v[1] / length) * ONE), Math.round((v[2] / length) * ONE)]
}

export const dot = (a: Vec, b: Vec): number => Math.floor((a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + 2048) / 4096)

export const cross = (a: Vec, b: Vec): Vec => [
  Math.floor((a[1] * b[2] - a[2] * b[1] + 2048) / 4096),
  Math.floor((a[2] * b[0] - a[0] * b[2] + 2048) / 4096),
  Math.floor((a[0] * b[1] - a[1] * b[0] + 2048) / 4096),
]

export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const scale = (v: Vec, by: number): Vec => [fxmul(v[0], by), fxmul(v[1], by), fxmul(v[2], by)]

/**
 * The particle library's random numbers (SPLRandom): one state, stepped as s ← s · 0x5EEDF715 + 0x1B0CB173 mod 2³²,
 * the new state being the draw. The games never seed it; here each playing is seeded, so that it plays alike each time.
 */
export class SplRandom {
  private state: number

  constructor(seed: number) {
    this.state = seed >>> 0
  }

  /** The next state, as an unsigned 32-bit number. */
  next(): number {
    this.state = (Math.imul(this.state, 0x5eedf715) + 0x1b0cb173) >>> 0
    return this.state
  }

  /** A signed 24-bit number. */
  r24(): number {
    return (this.next() | 0) >> 8
  }

  /** A number in [−r, r·255/256], floored. */
  range(r: number): number {
    return Math.floor((r * (this.next() >>> 23) - r * 256) / 256)
  }

  /** `v` scaled by 255/256, more or less by up to about `variance`/256. */
  vary(v: number, variance: number): number {
    return Math.floor((v * (255 + variance - ((variance * (this.next() >>> 24)) >> 7))) / 256)
  }

  /** A byte, the state's top eight bits. */
  byte(): number {
    return this.next() >>> 24
  }

  /** Twelve bits, the state's top. */
  bits12(): number {
    return this.next() >>> 20
  }

  /** Sixteen bits, the state's bottom. */
  bits16(): number {
    return this.next() & 0xffff
  }

  /** A direction: three signed 24-bit draws, x then y then z, normalized. */
  unitVec3(): Vec {
    const x = this.r24()
    const y = this.r24()
    const z = this.r24()
    return normalize([x, y, z])
  }

  /** A direction in the plane: two draws, normalized. */
  unitVecXY(): Vec {
    const x = this.r24()
    const y = this.r24()
    return normalize([x, y, 0])
  }
}

/** A string's seed for the random numbers: the same playing draws the same numbers. */
export function seedOf(text: string): number {
  let hash = 2166136261
  for (let index = 0; index < text.length; index++) hash = Math.imul(hash ^ text.charCodeAt(index), 16777619)
  return hash >>> 0
}

/** A DS colour (5 bits each of red, green and blue, red lowest) as red, green and blue from 0 to 255. */
export function rgbOf(color: number): [number, number, number] {
  const channel = (bits: number): number => Math.round((bits * 255) / 31)
  return [channel(color & 31), channel((color >> 5) & 31), channel((color >> 10) & 31)]
}
