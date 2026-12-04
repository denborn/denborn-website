/**
 * How each Pokémon evolves in Denborn, from the engine's records.
 *
 * The owner's general rules cover most ways of evolving (decisions 7 and 379
 * to 381). The others each need a ruling of their own, kept in
 * data-sources/rulings.json (decision 382): the build stops on an evolution
 * that no rule and no ruling covers, and on a ruling that no longer answers
 * what the engine says. Pure: the records and the rulings are handed in.
 */
import type { Evolution, EvolutionNeed, Gender } from '../../../src/data/types.ts'
import { MONEY_MAX } from '../../../src/domain/after-fight.ts'
import { HP_MAX, MOVE_USES_MAX } from '../../../src/shared/schema/common.ts'
import { toId } from './texts.ts'

/** What the engine says of one evolution: what its record of the evolved Pokémon states. */
export interface EvolutionRecord {
  /** The Pokémon that evolves, and the one it becomes, by id: a species, or a form (decision 389). */
  from: string
  to: string
  /** The species of the one it becomes, when that is a form of it. */
  toSpecies?: string
  /** Their names, for the build's report. */
  fromName: string
  toName: string
  /** The engine's kind of evolution; nothing for one by level. */
  evoType?: string
  evoLevel?: number
  evoItem?: string
  evoMove?: string
  evoCondition?: string
  /** The one gender each of them can be, when it has only one. */
  fromGender?: Gender
  toGender?: Gender
}

/** The owner's ruling on one evolution, by the id of the Pokémon evolved into. */
export interface EvolutionRuling {
  /** The decision of DECISIONS.md that ruled it. */
  decision: number
  /** What the engine said of the evolution when it was ruled (`engineWords`): a ruling the engine no longer agrees with is not applied. */
  engine: string
  needs: EvolutionNeed[]
  /** The Pokémon it is from in Denborn, where the engine's is a form left out (decision 424: a Rockruff with Own Tempo is a Rockruff). */
  from?: string
  /** Where what it asks was read, when the engine does not say it (decision 425's natures). */
  source?: string
}

export interface MappedEvolutions {
  /** Each Pokémon's evolutions, by its id, in the order of the records. */
  bySource: Map<string, Evolution[]>
  problems: string[]
}

/** What a need of an evolution is checked against once the game data is built: what the Pokémon learns, and the data's own ids. */
export interface NeedCheck {
  /** The Pokémon that evolves: its English name, for the words, and the moves it learns. */
  name: string
  learnset: readonly { move: string }[]
  /** The type of each move of the data, by id; the ids of its items, species, types (by lower-case id), Abilities and natures. */
  moveTypes: Readonly<Record<string, string>>
  items: ReadonlySet<string>
  species: ReadonlySet<string>
  types: ReadonlySet<string>
  abilities: ReadonlySet<string>
  natures: ReadonlySet<string>
}

/** Whether a count a sheet keeps can reach the number asked: a whole number from 1 to `most`. */
const countable = (value: number, most: number): boolean => Number.isInteger(value) && value >= 1 && value <= most

/** Why a need of an evolution could never be met with this game data: an item, a Pokémon or a type it lacks, a move the Pokémon never learns. */
export function needProblems(need: EvolutionNeed, check: NeedCheck): string[] {
  const { name } = check
  const learns = (move: (id: string) => boolean): boolean => check.learnset.some((known) => move(known.move))
  switch (need.need) {
    case 'level':
    case 'stats':
      return []
    case 'item':
      return check.items.has(need.item) ? [] : [`${name}: unknown evolution item ${need.item}`]
    case 'anyItem':
      return need.items.length === 0 ? [`${name} evolves by one of no items`] : need.items.filter((item) => !check.items.has(item)).map((item) => `${name}: unknown evolution item ${item}`)
    // A move it can never have would be an evolution that never happens.
    case 'move':
      return learns((move) => move === need.move) ? [] : [`${name} evolves knowing the move "${need.move}", which it does not learn`]
    case 'moveType':
      if (!check.types.has(need.type.toLowerCase())) return [`${name} evolves knowing a move of the type "${need.type}", which the data does not have`]
      return learns((move) => check.moveTypes[move] === need.type) ? [] : [`${name} evolves knowing a ${need.type} move, but learns none`]
    case 'teammate':
      return check.species.has(need.species) ? [] : [`${name} evolves beside "${need.species}", which is not in the pack`]
    case 'teammateType':
      return check.types.has(need.type.toLowerCase()) ? [] : [`${name} evolves beside a Pokémon of the type "${need.type}", which the data does not have`]
    case 'money':
      return Number.isInteger(need.amount) && need.amount >= 1 && need.amount <= MONEY_MAX ? [] : [`${name} evolves for ${need.amount} Pokédollars, which no sheet can spend`]
    case 'moveUses': {
      const problems = learns((move) => move === need.move) ? [] : [`${name} evolves after using the move "${need.move}", which it does not learn`]
      return countable(need.uses, MOVE_USES_MAX) ? problems : [...problems, `${name} evolves after ${need.uses} uses of a move, which no sheet counts`]
    }
    case 'ability':
      return check.abilities.has(need.ability) ? [] : [`${name} evolves by the Ability "${need.ability}", which the data does not have`]
    case 'nature': {
      const unknown = need.natures.filter((nature) => !check.natures.has(nature))
      return need.natures.length === 0 ? [`${name} evolves by none of the natures`] : unknown.map((nature) => `${name} evolves by the nature "${nature}", which the data does not have`)
    }
    case 'fightCrits':
      return countable(need.crits, MOVE_USES_MAX) ? [] : [`${name} evolves after ${need.crits} critical hits in a fight, which no sheet keeps`]
    case 'hpLost':
      return countable(need.hp, HP_MAX) ? [] : [`${name} evolves having lost ${need.hp} HP, which no sheet can lose`]
    case 'recoilTaken':
      return countable(need.hp, MOVE_USES_MAX) ? [] : [`${name} evolves after ${need.hp} HP of recoil, which no sheet counts`]
  }
}

/** The Linking Cord stands for a trade (decision 7), the Soothe Bell for friendship (decision 379). */
const LINKING_CORD = 'linkingcord'
const SOOTHE_BELL = 'soothebell'
/** Nothing in Denborn has a time of day (decisions 379 and 380): these conditions ask for nothing. */
const NO_DAY_OR_NIGHT = new Set(['during the day', 'at night'])

/** The engine's record of an evolution in one line: what a ruling answers. */
export function engineWords(record: EvolutionRecord): string {
  const how = [record.evoType ?? 'level', record.evoLevel, record.evoItem, record.evoMove].filter((part) => part !== undefined).join(' ')
  return record.evoCondition ? `${how}: ${record.evoCondition}` : how
}

/** What the general rules make of a record; nothing when none of them covers its kind. */
function byGeneralRule(record: EvolutionRecord): EvolutionNeed[] | undefined {
  const item = record.evoItem === undefined ? undefined : toId(record.evoItem)
  switch (record.evoType) {
    case undefined:
      return record.evoLevel === undefined ? undefined : [{ need: 'level', level: record.evoLevel }]
    case 'useItem':
    case 'levelHold':
      return item === undefined ? undefined : [{ need: 'item', item }]
    case 'trade':
      return [{ need: 'item', item: item ?? LINKING_CORD }]
    case 'levelFriendship':
      return [{ need: 'item', item: SOOTHE_BELL }]
    case 'levelMove':
      return record.evoMove === undefined ? undefined : [{ need: 'move', move: toId(record.evoMove) }]
    default:
      return undefined
  }
}

/** Why the general rules are not enough for a record, when they are not. */
function whyRuled(record: EvolutionRecord, likeAnother: boolean): string | undefined {
  if (record.evoCondition !== undefined && !NO_DAY_OR_NIGHT.has(record.evoCondition)) return `on a condition ("${record.evoCondition}")`
  if (!byGeneralRule(record)) return record.evoType === undefined ? 'at no stated level' : `by "${record.evoType}", which no general rule covers`
  // What becomes of the gender of a Pokémon that evolves into one with none is not for a general rule to say.
  if (record.toGender === 'N' && record.fromGender !== 'N') return 'into a Pokémon with no gender'
  if (likeAnother) return 'as another of its evolutions does, with nothing to tell them apart'
  return undefined
}

/** The species a record evolves into. */
const speciesOf = (record: EvolutionRecord): string => record.toSpecies ?? record.to

/** Male and female forms of one Pokémon are told apart by the gender of whoever evolves: each takes the form of its own. */
const byGender = (a: EvolutionRecord, b: EvolutionRecord): boolean => a.toGender !== undefined && b.toGender !== undefined && a.toGender !== 'N' && b.toGender !== 'N' && a.toGender !== b.toGender
/** Whether two evolutions of one Pokémon ask for the same, with nothing in the game data to say which happens. */
const alike = (a: EvolutionRecord, b: EvolutionRecord): boolean => JSON.stringify(byGeneralRule(a)) === JSON.stringify(byGeneralRule(b)) && !byGender(a, b)
/**
 * Two evolutions alike into one species, a form of it or two, are the player's
 * to pick, EVOLVE offering both (decisions 392 and 426): Pikachu into Raichu or
 * an Alolan Raichu, Spewpa into any of Vivillon's patterns.
 */
const theirPick = (a: EvolutionRecord, b: EvolutionRecord): boolean => speciesOf(a) === speciesOf(b)

/**
 * Every Pokémon's evolutions. A record the general rules cover takes what
 * they say; a record with a ruling takes the ruling; any other is a problem,
 * and so is a ruling that answers nothing, or no longer what the engine says.
 */
export function mapEvolutions(records: readonly EvolutionRecord[], rulings: Readonly<Record<string, EvolutionRuling>>): MappedEvolutions {
  const bySource = new Map<string, Evolution[]>()
  const problems: string[] = []
  const answered = new Set<string>()

  for (const record of records) {
    const ruling = rulings[record.to]
    const siblings = records.filter((other) => other.from === record.from && other !== record)
    const why = whyRuled(record, siblings.some((other) => alike(record, other) && !theirPick(record, other)))
    // Where the player picks among alike evolutions, a ruling may still add what tells them apart in Denborn (decisions 424, 425).
    const mayAdd = siblings.some((other) => alike(record, other) && theirPick(record, other))
    let needs = byGeneralRule(record)
    let from = record.from
    if (ruling) {
      answered.add(record.to)
      if (ruling.engine !== engineWords(record)) {
        problems.push(`The ruling on ${record.fromName} into ${record.toName} answers "${ruling.engine}", but the engine now says "${engineWords(record)}"`)
      } else if (why === undefined && !(mayAdd && JSON.stringify(ruling.needs) !== JSON.stringify(needs))) {
        problems.push(`The ruling on ${record.fromName} into ${record.toName} is not needed: the general rules cover it`)
      } else {
        needs = ruling.needs
        from = ruling.from ?? record.from
      }
    } else if (why !== undefined) {
      problems.push(`${record.fromName} evolves into ${record.toName} ${why}: no decision covers it (engine: "${engineWords(record)}")`)
      continue
    }
    const evolution: Evolution = { to: speciesOf(record), needs: needs ?? [] }
    if (record.toSpecies !== undefined && record.toSpecies !== record.to) evolution.form = record.to
    if (needs) bySource.set(from, [...(bySource.get(from) ?? []), evolution])
  }

  for (const target of Object.keys(rulings)) {
    if (!answered.has(target)) problems.push(`The ruling on the evolution into "${target}" answers no evolution of the game data`)
  }
  return { bySource, problems }
}
