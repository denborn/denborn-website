/**
 * The lists a class's condition and features are read from, against the
 * engine's own marks where it has some: a list that says "the games' punches"
 * or "every attack of priority above 0" must not drift from what the engine
 * plays.
 */
import { Dex } from '@pkmn/sim'
import { describe, expect, it } from 'vitest'
import {
  HEAL_OTHER_ABILITIES,
  HEAL_OTHER_MOVES,
  PRIORITY_ATTACKS,
  PRIORITY_ATTACKS_LEFT_OUT,
  PUNCH_MOVES,
  PUNCH_MOVES_ADDED,
  REDIRECTING_ABILITIES,
  REDIRECTING_MOVES,
  SCREEN_MOVES,
  SCREEN_REMOVING_ATTACKS,
} from '../game-rules/class-lists'
import { registerDenborn } from './engine/format'
import { MOD_ID } from './versions'

registerDenborn()
const dex = Dex.mod(MOD_ID)

/** The engine's moves a Denborn Pokémon may know: those of the latest games and those of earlier ones, not Max Moves, Z-Moves or fan-made ones. */
const playable = dex.moves.all().filter((move) => (move.isNonstandard === null || move.isNonstandard === 'Past') && !move.isMax && !move.isZ)

const sorted = (ids: readonly string[]): string[] => [...ids].sort()

describe('the lists the classes read, against the engine', () => {
  it('name moves and Abilities the engine has', () => {
    for (const id of [...HEAL_OTHER_MOVES, ...REDIRECTING_MOVES, ...SCREEN_MOVES, ...PRIORITY_ATTACKS, ...SCREEN_REMOVING_ATTACKS, ...PUNCH_MOVES]) expect(dex.moves.get(id).exists, id).toBe(true)
    for (const id of [...HEAL_OTHER_ABILITIES, ...REDIRECTING_ABILITIES]) expect(dex.abilities.get(id).exists, id).toBe(true)
  })

  it('have as punches the moves the engine marks as punches, and those the owner added', () => {
    const marked = playable.filter((move) => move.flags.punch).map((move) => move.id)
    expect(sorted(PUNCH_MOVES)).toEqual(sorted([...marked, ...PUNCH_MOVES_ADDED]))
  })

  it('have as priority attacks every damaging move of priority above 0, but those ruled out', () => {
    const fast = playable.filter((move) => move.priority > 0 && move.category !== 'Status').map((move) => move.id)
    expect(sorted([...PRIORITY_ATTACKS, ...PRIORITY_ATTACKS_LEFT_OUT])).toEqual(sorted(fast))
  })

  it('have as screens moves that put their own condition on a side', () => {
    for (const id of SCREEN_MOVES) expect(dex.moves.get(id).sideCondition, id).toBe(id)
  })
})
