/**
 * Evolution (spec section 3; decisions 7, 168, 169, 379 to 382 and 396 to
 * 408): never forced, asked for by the character's player. An evolution is
 * offered once everything it asks for is there: a level reached, an item in
 * the character's own Bag (a stone, the Linking Cord, the Soothe Bell, what
 * the games want held) or one of several, a move among its own or a move of
 * a type, a move used so many times in fights, its Attack against its
 * Defense, a teammate or a teammate of a type, Pokédollars. The items and the
 * Pokédollars are spent. The campaign's list of playable Pokémon does not
 * limit it (decision 168).
 */
import type { DataPack, Evolution, EvolutionNeed, Gender, SpeciesData } from '../data/types.ts'
import type { CharacterDocument } from '../shared/schema/character.ts'
import type { ItemStack } from '../shared/schema/common.ts'
import { countOf, withFewer } from './bag.ts'
import { type Changed, revised } from './changed.ts'
import { maxHpOf, statsOf } from './character-check.ts'
import { pokemonNow } from './pokemon-now.ts'

/** What an evolution may ask of others than the character itself. Outside a session there is nobody else. */
export interface EvolutionContext {
  /** The species of the other members of the session's party. */
  teammates: readonly string[]
}

/** An evolution the character's species has, and what it still lacks. */
export interface EvolutionOffer extends Evolution {
  /** The needs not met yet; none when it can happen now. */
  missing: EvolutionNeed[]
}

function isMet(need: EvolutionNeed, character: CharacterDocument, pack: DataPack, context: EvolutionContext | undefined): boolean {
  switch (need.need) {
    case 'level':
      return character.level >= need.level
    case 'item':
      // One of it in the character's own Bag: the one it holds does not count.
      return countOf(character.bag, need.item) > 0
    case 'move':
      return character.moves.some((slot) => slot.id === need.move)
    case 'stats': {
      const stats = statsOf(character, pack)
      if (!stats) return false
      return need.attack === 'above' ? stats.atk > stats.def : need.attack === 'below' ? stats.atk < stats.def : stats.atk === stats.def
    }
    case 'teammate':
      return context?.teammates.includes(need.species) ?? false
    case 'moveType':
      return character.moves.some((slot) => pack.moves[slot.id]?.type === need.type)
    case 'teammateType':
      return context?.teammates.some((teammate) => pack.species[teammate]?.types.includes(need.type)) ?? false
    case 'anyItem':
      return itemsOffered(character.bag, need.items).length > 0
    case 'money':
      return character.money >= need.amount
    case 'moveUses':
      return usesOf(character, need.move) >= need.uses
  }
}

/** How many times the character has used a move in fights, as its sheet counts them (decisions 397 and 398). */
export function usesOf(character: CharacterDocument, move: string): number {
  return character.moveUses?.find((counted) => counted.move === move)?.uses ?? 0
}

/** The moves whose uses a sheet counts: those an evolution of the game data asks to be used. */
export function countedMoves(pack: DataPack): ReadonlySet<string> {
  const counted = Object.values(pack.species).flatMap((species) => species.evolutions.flatMap((evolution) => evolution.needs.flatMap((need) => (need.need === 'moveUses' ? [need.move] : []))))
  return new Set(counted)
}

/** Those of the items given that are in the Bag, in the order given. */
function itemsOffered(bag: readonly ItemStack[], items: readonly string[]): string[] {
  return items.filter((item) => countOf(bag, item) > 0)
}

/**
 * The items of its own Bag an evolution lets the player choose from, one to
 * spend (decision 405): those of its `anyItem` need that it holds. With one of
 * them only, there is nothing to choose.
 */
export function itemsToPick(character: CharacterDocument, needs: readonly EvolutionNeed[]): string[] {
  return needs.flatMap((need) => (need.need === 'anyItem' ? itemsOffered(character.bag, need.items) : []))
}

/**
 * The gender a Pokémon has once evolved, as in the games: its own, or none
 * when the new form has no gender. Nothing when the new form is never of its
 * gender: that evolution is not one of its own.
 */
function genderAfterEvolving(gender: Gender, target: SpeciesData): Gender | undefined {
  if (target.genders.includes(gender)) return gender
  return target.genders.includes('N') ? 'N' : undefined
}

/** Every evolution of the character's species into a Pokémon the game data has, and that its gender can become. */
export function evolutionOffers(character: CharacterDocument, pack: DataPack, context?: EvolutionContext): EvolutionOffer[] {
  const species = pack.species[character.species]
  if (!species) return []
  return species.evolutions.flatMap((evolution) => {
    const target = pack.species[evolution.to]
    if (!target || genderAfterEvolving(character.gender, target) === undefined) return []
    return [{ ...evolution, missing: evolution.needs.filter((need) => !isMet(need, character, pack, context)) }]
  })
}

/**
 * The Ability a Pokémon has once evolved, as in the games (decision 169): it
 * keeps its place. A hidden Ability becomes the new form's hidden one; a first
 * or second Ability its first or second; where the new form has no such
 * place, it gets the first.
 */
export function abilityAfterEvolving(ability: string, from: SpeciesData, to: SpeciesData): string {
  const ordinary = (species: SpeciesData): string[] => species.abilities.filter((other) => other !== species.hiddenAbility)
  const first = ordinary(to)[0] ?? to.abilities[0] ?? ability
  if (ability === from.hiddenAbility) return to.hiddenAbility ?? first
  return ordinary(to)[ordinary(from).indexOf(ability)] ?? first
}

export type EvolutionProblem =
  /** A dead character does not evolve until it is brought back. */
  | 'dead'
  | 'no-such-evolution'
  /** What the evolution asks for and the character lacks: the first of them. */
  | EvolutionNeed['need']

/**
 * The Bag and the Pokédollars once the evolution has spent what it asks for:
 * each item, the one of several the player picked (`spend`, needless when the
 * Bag holds only one of them), the Pokédollars. Nothing when something is not
 * there, or when which item to spend is not said and could be another.
 */
function spentOnEvolving(character: CharacterDocument, needs: readonly EvolutionNeed[], spend: string | undefined): { bag: readonly ItemStack[]; money: number } | undefined {
  let bag: readonly ItemStack[] | undefined = character.bag
  let money = character.money
  for (const need of needs) {
    if (need.need === 'item') bag = bag && withFewer(bag, need.item, 1)
    if (need.need === 'anyItem') {
      const offered = itemsOffered(character.bag, need.items)
      const picked = spend === undefined ? (offered.length === 1 ? offered[0] : undefined) : offered.includes(spend) ? spend : undefined
      bag = picked === undefined ? undefined : bag && withFewer(bag, picked, 1)
    }
    if (need.need === 'money') money -= need.amount
  }
  return bag && money >= 0 ? { bag, money } : undefined
}

/**
 * The character evolved into `to`: its species and its Ability change, its
 * stats follow, and its HP rises by what its maximum gained (a Pokémon at 0
 * HP stays there). Each item the evolution asks for is spent, the one of
 * several its player picked (`spend`), and the Pokédollars it asks for. Its
 * name, level, moves and everything else stay: new moves are chosen at the
 * next rest.
 */
export function evolved(character: CharacterDocument, to: string, pack: DataPack, context?: EvolutionContext, spend?: string): Changed<EvolutionProblem> {
  if (character.condition.state === 'dead') return { ok: false, problem: 'dead' }
  const species = pack.species[to]
  const offer = evolutionOffers(character, pack, context).find((evolution) => evolution.to === to)
  const gender = species && genderAfterEvolving(character.gender, species)
  // Each as it is: a female of a species the engine splits by gender is its female form (decision 409).
  const from = pokemonNow(pack, character.species, character.gender)
  const target = gender === undefined ? undefined : pokemonNow(pack, to, gender)
  if (!from || !target || !offer || gender === undefined) return { ok: false, problem: 'no-such-evolution' }
  const [lacking] = offer.missing
  if (lacking) return { ok: false, problem: lacking.need }

  const spent = spentOnEvolving(character, offer.needs, spend)
  if (!spent) return { ok: false, problem: 'item' }
  const next = revised(character, { species: target.id, gender, ability: abilityAfterEvolving(character.ability, from, target), bag: [...spent.bag], money: spent.money })
  const before = maxHpOf(character, pack)
  const after = maxHpOf(next, pack)
  if (character.hp === 0 || before === undefined || after === undefined) return { ok: true, character: next }
  return { ok: true, character: { ...next, hp: Math.max(1, Math.min(after, character.hp + (after - before))) } }
}
