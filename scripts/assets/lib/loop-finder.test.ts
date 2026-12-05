import { describe, expect, it } from 'vitest'
import { findLoop } from './loop-finder'

const RATE = 1000

/** Noise that is the same at every run, from its seed. */
function noise(seconds: number, seed: number): Float32Array {
  const out = new Float32Array(Math.round(seconds * RATE))
  let state = seed
  for (let i = 0; i < out.length; i++) {
    state = (state * 1_103_515_245 + 12_345) % 2 ** 31
    out[i] = state / 2 ** 30 - 1
  }
  return out
}

/** A track as a soundtrack has it: an opening, its loop twice, then the loop again fading out. */
function track(opening: Float32Array, loop: Float32Array, fadeSeconds = 2): Float32Array {
  const fade = loop.slice(0, fadeSeconds * RATE).map((sample, i, all) => sample * (1 - i / all.length))
  const out = new Float32Array(opening.length + 2 * loop.length + fade.length)
  out.set(opening, 0)
  out.set(loop, opening.length)
  out.set(loop, opening.length + loop.length)
  out.set(fade, opening.length + 2 * loop.length)
  return out
}

/** The step a loop's start is found at: 50 ms. */
const STEP = 50

describe('where a track loops', () => {
  it('finds the passage played twice: its length to the sample, its start within a step after the opening', () => {
    const found = findLoop(track(noise(3, 1), noise(7, 2)), { rate: RATE, shortest: 2 })
    expect(found && found.end - found.start).toBe(7000)
    expect(found?.start).toBeGreaterThanOrEqual(3000)
    expect(found?.start).toBeLessThanOrEqual(3000 + 2 * STEP)
    expect(found?.residual).toBeLessThan(1e-6)
  })

  it('starts the loop wholly inside it when the opening ends between two steps', () => {
    const found = findLoop(track(noise(3.01, 1), noise(7, 2)), { rate: RATE, shortest: 2 })
    expect(found?.start).toBeGreaterThan(3010)
    expect(found && found.end - found.start).toBe(7000)
  })

  it('finds a loop whose second time round differs a little, as a soundtrack\'s does', () => {
    const loop = noise(7, 2)
    const music = track(noise(3, 1), loop)
    const hiss = noise(7, 3)
    // A tenth of the loudness again, at random: twice what a battle's drums differ by.
    for (let i = 0; i < loop.length; i++) music[3000 + loop.length + i] = (music[3000 + loop.length + i] ?? 0) + 0.1 * (hiss[i] ?? 0)
    const found = findLoop(music, { rate: RATE, shortest: 2 })
    expect(found && found.end - found.start).toBe(7000)
    expect(found?.residual).toBeGreaterThan(0)
  })

  it('finds no loop in music that never comes back', () => {
    expect(findLoop(noise(20, 4), { rate: RATE, shortest: 2 })).toBeUndefined()
  })

  it('looks only around a length given, when given one', () => {
    const music = track(noise(3, 1), noise(7, 2))
    expect(findLoop(music, { rate: RATE, near: { length: 7, within: 0.5 } })).toMatchObject({ end: expect.any(Number) as number })
    expect(findLoop(music, { rate: RATE, near: { length: 5, within: 0.5 } })).toBeUndefined()
  })
})
