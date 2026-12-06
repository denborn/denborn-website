import { describe, expect, it } from 'vitest'
import { spritePointsOf } from './sprite-points.ts'

describe('spritePointsOf', () => {
  const point = (sha256: string) => ({ x: 13, y: 38, from: 'games' as const, sha256 })

  it('gives each battle sprite its point by its address, and leaves other pictures out', () => {
    expect(spritePointsOf({ 'gen5ani/made-up.gif': 'aa', 'gen5-back/made-up.png': 'bb', 'itemicons-sheet.png': 'cc' }, { 'gen5ani/made-up.gif': point('aa'), 'gen5-back/made-up.png': point('bb') })).toEqual({
      points: { '/sprites/gen5ani/made-up.gif': [13, 38], '/sprites/gen5-back/made-up.png': [13, 38] },
      problems: [],
    })
  })

  it('stops on a picture with no point, or whose point was found on another file', () => {
    const { problems } = spritePointsOf({ 'gen5ani/one.gif': 'aa', 'gen5ani/two.gif': 'bb' }, { 'gen5ani/two.gif': point('old') })
    expect(problems).toEqual([expect.stringContaining('gen5ani/one.gif: no point'), expect.stringContaining('gen5ani/two.gif: its point was found on another picture')])
  })
})
