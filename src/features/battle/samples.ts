/** A party made up for the board, built the way the app builds characters. Never part of the app. */
import type { DataPack } from '../../data/types'
import { maxHpOf } from '../../domain/character-check'
import { sampleCharacter } from '../../domain/samples'
import { speciesEntry } from '../../domain/species-entry'
import { expForLevel } from '../../game-rules/exp'
import { maxPp } from '../../game-rules/pp'
import type { CharacterDocument } from '../../shared/schema/character'
import type { CampaignRules } from '../../shared/schema/rules'
import { type DraftChoice, choose, draftPokemon, movesOffered } from '../creation/draft'
import { enemyContext, enemyOf, newEnemy } from '../encounters/encounter-draft'

/** Six moves among those offered: the ones asked for when they are offered, then the last of the list. */
function known(offered: readonly string[], wanted: readonly string[]): string[] {
  const first = wanted.filter((move) => offered.includes(move))
  return [...first, ...offered.filter((move) => !first.includes(move)).slice(-6)].slice(0, 6)
}

/**
 * A character of that species and level, with up to six of the moves it may know (those asked for first) and a few things in its bag;
 * in a form it keeps, and holding an item, when they are said (decision 389).
 */
export function sampleHero(pack: DataPack, rules: CampaignRules, id: string, species: string, level: number, nickname: string, wanted: readonly string[] = [], kept: { form?: string; heldItem?: string; ability?: string } = {}): CharacterDocument {
  const context = enemyContext(rules, pack, level)
  const data = speciesEntry(pack, species)
  let build = choose(newEnemy(id, rules).build, { choose: 'species', species }, context)
  if (kept.form) build = { ...build, form: kept.form }
  const own = draftPokemon(build, pack)
  const choices: DraftChoice[] = [
    { choose: 'gender', gender: data?.genders[0] ?? 'N' },
    { choose: 'nature', nature: 'jolly' },
    { choose: 'ability', ability: kept.ability ?? own?.abilities[0] ?? '' },
    ...known(movesOffered(build, context), wanted).map((move): DraftChoice => ({ choose: 'move', move })),
  ]
  for (const choice of choices) build = choose(build, choice, context)
  const made = enemyOf({ id, level, class: 'minion', agony: false, build, ppUps: {} }, rules)
  if (!made) throw new Error(`The board's ${species} could not be built`)

  const base = sampleCharacter(pack, level, nickname, 1, 0)
  const character: CharacterDocument = {
    ...base,
    id,
    species: made.species,
    gender: made.gender,
    exp: expForLevel(level),
    ability: made.ability,
    ivs: made.ivs,
    evs: made.evs,
    moves: made.moves.map((slot) => {
      const move = pack.moves[slot.id]
      return { id: slot.id, ppUps: 0, pp: move ? maxPp(move.pp, 0, move.fixedPp) : 1 }
    }),
    bag: ['potion', 'ether', 'fullheal', 'revive'].filter((item) => pack.items[item]?.bag).map((item, index) => ({ item, quantity: 3 - (index % 2) })),
    hp: 1,
  }
  if (made.nature) character.nature = made.nature
  if (made.form) character.form = made.form
  delete character.status
  delete character.heldItem
  if (kept.heldItem) character.heldItem = kept.heldItem
  return { ...character, hp: maxHpOf(character, pack) ?? 1 }
}
