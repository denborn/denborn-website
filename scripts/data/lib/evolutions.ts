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
import { toId } from './texts.ts'

/** What the engine says of one evolution: what its record of the evolved Pokémon states. */
export interface EvolutionRecord {
  /** The Pokémon that evolves, and the one it becomes, by id. */
  from: string
  to: string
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
}

export interface MappedEvolutions {
  /** Each Pokémon's evolutions, by its id, in the order of the records. */
  bySource: Map<string, Evolution[]>
  problems: string[]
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

/** Male and female forms of one Pokémon are told apart by the gender of whoever evolves: each takes the form of its own. */
const byGender = (a: EvolutionRecord, b: EvolutionRecord): boolean => a.toGender !== undefined && b.toGender !== undefined && a.toGender !== 'N' && b.toGender !== 'N' && a.toGender !== b.toGender
/** Whether two evolutions of one Pokémon ask for the same, with nothing in the game data to say which happens. */
const alike = (a: EvolutionRecord, b: EvolutionRecord): boolean => JSON.stringify(byGeneralRule(a)) === JSON.stringify(byGeneralRule(b)) && !byGender(a, b)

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
    const why = whyRuled(record, siblings.some((other) => alike(record, other)))
    let needs = byGeneralRule(record)
    if (ruling) {
      answered.add(record.to)
      if (ruling.engine !== engineWords(record)) {
        problems.push(`The ruling on ${record.fromName} into ${record.toName} answers "${ruling.engine}", but the engine now says "${engineWords(record)}"`)
      } else if (why === undefined) {
        problems.push(`The ruling on ${record.fromName} into ${record.toName} is not needed: the general rules cover it`)
      } else needs = ruling.needs
    } else if (why !== undefined) {
      problems.push(`${record.fromName} evolves into ${record.toName} ${why}: no decision covers it (engine: "${engineWords(record)}")`)
      continue
    }
    if (needs) bySource.set(record.from, [...(bySource.get(record.from) ?? []), { to: record.to, needs }])
  }

  for (const target of Object.keys(rulings)) {
    if (!answered.has(target)) problems.push(`The ruling on the evolution into "${target}" answers no evolution of the game data`)
  }
  return { bySource, problems }
}
