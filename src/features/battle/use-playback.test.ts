import { describe, expect, it } from 'vitest'
import type { RoundScript } from './round-script'
import { scriptTold } from './use-playback'

const script: RoundScript = {
  steps: [
    { said: { key: 'move', pokemon: ['a'], move: 'tackle' }, show: ['a', 'b'], animation: { kind: 'move', move: 'tackle', user: 'a', target: 'b', targets: 1, hit: 0 } },
    { show: [], animation: { kind: 'field', name: 'Rain' } },
  ],
  unknown: [],
}

describe('the steps told', () => {
  it('leaves out those that only play an animation when animations are off, and keeps every other', () => {
    expect(scriptTold(script, true).steps).toHaveLength(2)
    expect(scriptTold(script, false).steps).toEqual([script.steps[0]])
  })
})
