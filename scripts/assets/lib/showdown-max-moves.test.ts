import { describe, expect, it } from 'vitest'
import { type MaxMove, drawnAs } from './showdown-max-moves.ts'

const move = (id: string, type: string, gmax = false, status = false): MaxMove => ({ id, type, gmax, status })
// A made-up table, as Showdown's is made: a Max Move drawn as a Z-Move, the Z-Move as another move's drawing or its own.
const TABLE = { maxspark: 'zspark', zspark: 'thunderclap', gmaxsparkle: 'zspark', maxshield: 'bunker', maxsplash: 'zsplash' }
const MOVES = [move('maxspark', 'Electric'), move('maxsplash', 'Water'), move('maxshield', 'Normal', false, true), move('gmaxsparkle', 'Electric', true), move('gmaxzap', 'Electric', true), move('gmaxglitter', 'Electric', true)]

describe('what a Max Move plays', () => {
  it('follows the table until a move the app has, a G-Max Move it leaves out playing its type\'s Max Move', () => {
    const has = (id: string) => ['thunderclap', 'bunker', 'zsplash', 'gmaxglitter'].includes(id)
    expect(drawnAs(MOVES, has, TABLE)).toEqual({
      aliases: { maxspark: 'thunderclap', maxsplash: 'zsplash', maxshield: 'bunker', gmaxsparkle: 'thunderclap', gmaxzap: 'thunderclap' },
      missing: [],
    })
  })

  it('says what it cannot find, and never loops on the table', () => {
    const looping = { ...TABLE, zspark: 'maxspark' }
    expect(drawnAs([move('maxspark', 'Electric')], () => false, looping)).toEqual({ aliases: {}, missing: ['maxspark'] })
  })
})
