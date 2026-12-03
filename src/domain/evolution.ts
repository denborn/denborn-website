/**
 * Evolution (spec section 3; decisions 7, 168, 169 and 379 to 382): never
 * forced, asked for by the character's player. An evolution is offered once
 * everything it asks for is there: a level reached, an item in the
 * character's own Bag (a stone, the Linking Cord, the Soothe Bell, what the
 * games want held), a move among its own, its Attack against its Defense, a
 * teammate. The item is spent. The campaign's list of playable Pokémon does
 * not limit it (decision 168).
 */
import type { DataPack, Evolution, EvolutionNeed, Gender, SpeciesData } from '../data/types.ts'
import type { CharacterDocument } from '../shared/schema/character.ts'
import type { ItemStack } from '../shared/schema/common.ts'
import { countOf, withFewer } from './bag.ts'
import { type Changed, revised } from './changed.ts'
import { maxHpOf, statsOf } from './character-check.ts'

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
  }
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

/** The Bag once every item the evolution asks for is spent; nothing when one of them is not in it. */
function bagAfterEvolving(bag: readonly ItemStack[], needs: readonly EvolutionNeed[]): readonly ItemStack[] | undefined {
  let left: readonly ItemStack[] | undefined = bag
  for (const need of needs) {
    if (need.need === 'item') left = left && withFewer(left, need.item, 1)
  }
  return left
}

/**
 * The character evolved into `to`: its species and its Ability change, its
 * stats follow, and its HP rises by what its maximum gained (a Pokémon at 0
 * HP stays there). Each item the evolution asks for is spent. Its name,
 * level, moves and everything else stay: new moves are chosen at the next
 * rest.
 */
export function evolved(character: CharacterDocument, to: string, pack: DataPack, context?: EvolutionContext): Changed<EvolutionProblem> {
  if (character.condition.state === 'dead') return { ok: false, problem: 'dead' }
  const from = pack.species[character.species]
  const target = pack.species[to]
  const offer = evolutionOffers(character, pack, context).find((evolution) => evolution.to === to)
  const gender = target && genderAfterEvolving(character.gender, target)
  if (!from || !target || !offer || gender === undefined) return { ok: false, problem: 'no-such-evolution' }
  const [lacking] = offer.missing
  if (lacking) return { ok: false, problem: lacking.need }

  const bag = bagAfterEvolving(character.bag, offer.needs)
  if (!bag) return { ok: false, problem: 'item' }
  const next = revised(character, { species: target.id, gender, ability: abilityAfterEvolving(character.ability, from, target), bag: [...bag] })
  const before = maxHpOf(character, pack)
  const after = maxHpOf(next, pack)
  if (character.hp === 0 || before === undefined || after === undefined) return { ok: true, character: next }
  return { ok: true, character: { ...next, hp: Math.max(1, Math.min(after, character.hp + (after - before))) } }
}
