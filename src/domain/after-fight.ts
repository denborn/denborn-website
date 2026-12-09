/**
 * A character once a fight is over: how the fight left it (decisions 58 and
 * 136), and what it is awarded (decisions 4, 130 and 161). Pure: the fight
 * itself is played elsewhere; this only writes its outcome into the document.
 */
import type { DataPack, EvolutionNeed } from '../data/types.ts'
import { MAJOR_STATUSES } from '../game-rules/bag-effects.ts'
import { MAX_LEVEL, expForLevel, levelForExp } from '../game-rules/exp.ts'
import type { CharacterDocument, MoveSlot } from '../shared/schema/character.ts'
import type { ItemStack } from '../shared/schema/common.ts'
import { COUNTED_MOVES_MAX, MOVE_USES_MAX } from '../shared/schema/common.ts'
import { maxHpOf } from './character-check.ts'
import { countedMoves } from './evolution.ts'
import { pokemonNow } from './pokemon-now.ts'

/** How a fight left one Pokémon. */
export interface FightLeft {
  hp: number
  /** Its maximum HP in the fight, which a form taken there may have changed (decision 413). */
  maxHp: number
  /** The engine's word for its status condition; empty when it has none. */
  status: string
  downed: boolean
  dead: boolean
  /** Agony stacks left, for a downed Pokémon. */
  stacks: number
  /** The PP left to each of its moves; when its Sketch copied any, its moves themselves, in the order the fight left them. */
  moves: readonly { id: string; pp: number }[]
  /** The moves its Sketch copied in the fight, in order, those it has since lost among them (decision 386). */
  sketched?: readonly string[] | undefined
  /** True when the item it held was eaten or used up. */
  itemSpent: boolean
  /** The moves it used itself in the fight, and how many times each (decisions 397 and 398). */
  moveUses?: Readonly<Record<string, number>> | undefined
  /** Its own critical hits in the fight (decision 428), and the HP of recoil it took and stood through (decision 430). */
  crits?: number | undefined
  recoil?: number | undefined
  /** The engine's name for what it is as the fight ends. */
  species?: string | undefined
  /** While it is still Dynamaxed as the fight ends: its HP and maximum undoubled. */
  dynamax?: { hp: number; maxHp: number } | undefined
}

const STATUSES = MAJOR_STATUSES
/** The most Pokédollars a sheet holds (the saved form's own limit). */
export const MONEY_MAX = 999_999_999

/**
 * Its HP once the fight is over, against its sheet's own maximum. A form the
 * fight brought with another maximum is gone, and the damage it took stays
 * (decision 413): never below 1 for one still standing. A Dynamax the fight
 * ends on ends with it: its HP are those it has undoubled (decision 562).
 */
function hpAfter(character: CharacterDocument, left: FightLeft, pack: DataPack): number {
  const { hp, maxHp } = left.dynamax ?? left
  const sheet = maxHpOf(character, pack)
  if (sheet === undefined || maxHp === sheet) return hp
  return Math.min(sheet, Math.max(1, sheet - (maxHp - hp)))
}

/**
 * Its uses of the moves an evolution counts, once the fight's are added
 * (decisions 397 and 398): the others are not kept. Those it had first, in
 * their order, then the new ones.
 */
function usesAfter(character: CharacterDocument, left: FightLeft, pack: DataPack): { move: string; uses: number }[] {
  const counted = countedMoves(pack)
  const uses = new Map((character.moveUses ?? []).map((kept) => [kept.move, kept.uses]))
  for (const [move, times] of Object.entries(left.moveUses ?? {})) {
    if (counted.has(move) && times > 0) uses.set(move, Math.min(MOVE_USES_MAX, (uses.get(move) ?? 0) + times))
  }
  return [...uses].map(([move, times]) => ({ move, uses: times })).slice(0, COUNTED_MOVES_MAX)
}

/** Its moves once the fight is over: each with the PP left to it, and, when its Sketch copied any, the list the fight ended with. */
function movesAfter(character: CharacterDocument, left: FightLeft): MoveSlot[] {
  const kept = (id: string): MoveSlot | undefined => character.moves.find((slot) => slot.id === id)
  // A move it kept keeps its PP Ups; a copy comes with none.
  if (left.sketched?.length && left.moves.length > 0) return left.moves.map((move) => ({ id: move.id, ppUps: kept(move.id)?.ppUps ?? 0, pp: move.pp }))
  return character.moves.map((slot) => ({ ...slot, pp: left.moves.find((move) => move.id === slot.id)?.pp ?? slot.pp }))
}

/**
 * The character as the fight left it: its HP, PP and status stay as they
 * are, its HP on its sheet's maximum; a downed character stays downed with its stacks, a dead one is dead;
 * an item eaten or used up is gone, while one knocked off, stolen or swapped
 * is back in its holder's hands; its bag is what the fight left of it. What
 * its Sketch copied is its own from then on (decision 386): its moves are
 * those the fight left it with, and each copy is one it may choose again. Its
 * uses of a move an evolution counts are added to its sheet's (decisions 397
 * and 398).
 */
export function afterFight(character: CharacterDocument, left: FightLeft, bag: readonly ItemStack[], pack: DataPack): CharacterDocument {
  const status = STATUSES.find((known) => known === left.status)
  const fallen = left.dead || left.downed
  const next: CharacterDocument = {
    ...character,
    revision: character.revision + 1,
    hp: fallen ? 0 : hpAfter(character, left, pack),
    condition: left.dead ? { state: 'dead' } : left.downed ? { state: 'downed', stacks: Math.min(3, Math.max(1, left.stacks)) } : { state: 'standing' },
    moves: movesAfter(character, left),
    bag: bag.map((stack) => ({ ...stack })),
  }
  // Nothing sticks to a Pokémon at 0 HP: its status went when it fell.
  if (status && !fallen) next.status = status
  else delete next.status
  if (left.itemSpent) delete next.heldItem
  const copied = left.sketched ?? []
  if (copied.length > 0) next.sketched = [...new Set([...(character.sketched ?? []), ...copied])]
  const uses = usesAfter(character, left, pack)
  if (uses.length > 0) next.moveUses = uses
  // What the evolutions of its Pokémon count (decisions 428 and 430): the most critical hits it landed in one fight, the
  // recoil it took in all. Nothing is counted of a Pokémon none of whose evolutions asks.
  const own = pokemonNow(pack, character)
  const asks = (need: EvolutionNeed['need']): boolean => own?.evolutions.some((evolution) => evolution.needs.some((one) => one.need === need)) ?? false
  if (left.crits && asks('fightCrits')) next.critsInOneFight = Math.min(MOVE_USES_MAX, Math.max(character.critsInOneFight ?? 0, left.crits))
  if (left.recoil && asks('recoilTaken')) next.recoilTaken = Math.min(MOVE_USES_MAX, (character.recoilTaken ?? 0) + left.recoil)
  // A form it was changed into that the fight took away for good is gone: a frozen Sky Shaymin is Land Shaymin (decision 393).
  const form = character.form === undefined ? undefined : pack.forms[character.form]
  if (form?.kind === 'change' && left.species === character.species) delete next.form
  return next
}

/**
 * The character with EXP and Pokédollars added. Its level follows its EXP at
 * once (decision 161): its stats follow the level, and its HP rises by what
 * its maximum gained, as in the games. A Pokémon at 0 HP stays there. The
 * points the level brings wait to be placed; its moves do not change.
 */
export function awarded(character: CharacterDocument, exp: number, money: number, pack: DataPack): CharacterDocument {
  const total = Math.min(expForLevel(MAX_LEVEL), character.exp + Math.max(0, Math.floor(exp)))
  const level = Math.max(character.level, levelForExp(total))
  const next: CharacterDocument = { ...character, revision: character.revision + 1, exp: total, level, money: Math.min(MONEY_MAX, character.money + Math.max(0, Math.floor(money))) }
  if (level === character.level || character.hp === 0) return next
  const before = maxHpOf(character, pack)
  const after = maxHpOf(next, pack)
  return before === undefined || after === undefined ? next : { ...next, hp: Math.min(after, character.hp + (after - before)) }
}
