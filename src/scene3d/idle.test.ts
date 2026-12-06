import { describe, expect, it } from 'vitest'
import { DEFAULT_CAMERA } from '../animations/bw/camera'
import { IDLE_SCRIPTS, IDLE_WAIT, type Waiting, nextScript, startWaiting, waitFrame } from './idle'
import { COMMAND_ZOOM } from './projection'

const never = (): number => {
  throw new Error('no script was to be picked')
}

/** A script playing from its start, as the waiting has just picked it. */
const playing = (script: number, saved = COMMAND_ZOOM): Waiting => ({ ...startWaiting(saved), waited: IDLE_WAIT, playing: { script, step: 0, move: undefined, frames: 0 } })

/** Frames until the script has played its last step; the waiting then. */
function playOut(waiting: Waiting): { waiting: Waiting; frames: number } {
  const script = waiting.playing?.script ?? -1
  const steps = IDLE_SCRIPTS[script]?.length ?? 0
  let frames = 0
  while (waiting.playing?.step !== steps) {
    waiting = waitFrame(waiting, never)
    if (++frames > 5000) throw new Error('the script never ends')
  }
  return { waiting, frames }
}

describe('a fight waiting (decision 499)', () => {
  it('rests on its camera for 900 frames, then moves', () => {
    let waiting = startWaiting(COMMAND_ZOOM)
    for (let i = 0; i < IDLE_WAIT; i++) waiting = waitFrame(waiting, never)
    expect(waiting.camera).toEqual(COMMAND_ZOOM)
    waiting = waitFrame(waiting, () => 0)
    expect(waiting.camera).not.toEqual(COMMAND_ZOOM)
  })

  it('never plays the first script first, nor any script twice running', () => {
    for (const r of [0, 0.19, 0.2, 0.5, 0.79, 0.8, 0.99999]) {
      expect(nextScript(0, () => r)).not.toBe(0)
      for (let last = 0; last < IDLE_SCRIPTS.length; last++) {
        const next = nextScript(last, () => r)
        expect(next).not.toBe(last)
        expect(next).toBeGreaterThanOrEqual(0)
        expect(next).toBeLessThan(IDLE_SCRIPTS.length)
      }
    }
  })

  it('gives every other script the same chance', () => {
    const counts = new Map<number, number>()
    for (let i = 0; i < 500; i++) counts.set(nextScript(2, () => i / 500), (counts.get(nextScript(2, () => i / 500)) ?? 0) + 1)
    expect([...counts.keys()].sort()).toEqual([0, 1, 3, 4, 5])
    expect(new Set(counts.values())).toEqual(new Set([100]))
  })

  it.each(IDLE_SCRIPTS.map((_, i) => i))('ends script %i exactly on the saved camera', (script) => {
    for (const saved of [COMMAND_ZOOM, DEFAULT_CAMERA]) expect(playOut(playing(script, saved)).waiting.camera).toEqual(saved)
  })

  it('goes on to the next script at once, with no new wait', () => {
    const ended = playOut(playing(3)).waiting
    const next = waitFrame(ended, () => 0)
    expect(next.last).toBe(3)
    expect(next.playing?.script).toBe(0)
    expect(next.camera).not.toEqual(ended.camera)
  })

  it('holds where a script waits: the fourth stands still 100 frames after its second move', () => {
    let waiting = playing(3)
    while (waiting.playing?.step !== 2) waiting = waitFrame(waiting, never)
    const held = waiting.camera
    for (let i = 0; i < 99; i++) {
      waiting = waitFrame(waiting, never)
      expect(waiting.camera).toEqual(held)
    }
  })
})
