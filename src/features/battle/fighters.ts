/**
 * The Pokémon of a fight as the battle screens draw them: what the fight says
 * of each (its place, its HP, what it carries), put together with its sheet
 * (its name, level and build) from the party or from the encounter.
 */
import type { DataPack, SpeciesData, SpriteSource } from '../../data/types'
import { gigantamaxFormOf, transformOf } from '../../domain/mega-and-gigantamax'
import { pokemonNow } from '../../domain/pokemon-now'
import { speciesEntry } from '../../domain/species-entry'
import { type LineSide, type Spot, isAdjacent } from '../../game-rules/reach'
import { type NatureEffect, type StatSpread, computeStats } from '../../game-rules/stats'
import type { PlayerFight } from '../../shared/protocol/battle'
import type { CharacterDocument } from '../../shared/schema/character'
import type { FieldState } from '../../ui'

/** The letters of the places on a line, from the left. */
const LETTERS = 'ABCDEF'

type Combatant = PlayerFight['combatants'][number]

/** What a Pokémon was built with: enough to work out its stats. */
interface Build {
  species: string
  level: number
  gender: 'M' | 'F' | 'N'
  nature?: string | undefined
  ivs: StatSpread
  evs: StatSpread
}

/** What the screens read of the Pokémon another looks like: enough for its picture, its icon and its types. A species has it, and so has a form a fight brings. */
export type Looks = SpriteSource & Pick<SpeciesData, 'num' | 'types'>

/** The HP a Pokémon is shown with: those it holds above its maximum counted (decision 633). How a bar shows them is for the board. */
export const hpShown = (now: { hp: number; overHp?: number | undefined }): number => now.hp + (now.overHp ?? 0)

export interface Fighter {
  id: string
  side: LineSide
  /** Its place on its line, from the left, and that place's letter. */
  position: number
  letter: string
  /** The name it goes by: its nickname, or its species' name. While it passes for another (Illusion), that one's. */
  name: string
  /** What it looks like right now: its own species, another's while transformed, a form a fight brought (decision 383), or the species of the Pokémon it passes for. */
  species: Looks | undefined
  gender: 'M' | 'F' | 'N'
  /** While it passes for another (decision 384): who it is behind the disguise, which its sheet tells. */
  behind?: { name: string; species: Looks | undefined; gender: 'M' | 'F' | 'N' }
  level: number
  /** Standing, downed, or gone: dead, or fainted as in the games, until a revival item is used on it. Its slot stays on the line. */
  state: FieldState
  /** Dynamaxed, or giant by its form (Eternamax, decision 567): the scene draws it larger, under its clouds. */
  giant: boolean
  /** Its stats before any stage, as its sheet gives them; nothing when its species is not in the game data. */
  stats: StatSpread | undefined
  /** True when it carries stat changes, or an effect of its own that the games have a name for. */
  changed: boolean
  /** What the fight says of it. */
  now: Combatant
}

function natureOf(pack: DataPack, id: string | undefined): NatureEffect {
  const nature = id ? pack.natures[id] : undefined
  return nature ? { ...(nature.plus ? { plus: nature.plus } : {}), ...(nature.minus ? { minus: nature.minus } : {}) } : {}
}

/**
 * Everyone on the field, the party's line first, each line from the left.
 * `named` holds the effects the games have a name for: the others are the
 * engine's own bookkeeping, and mark nobody.
 */
export function fightersOf(fight: PlayerFight, party: readonly CharacterDocument[], pack: DataPack, language: 'en' | 'fr', named: ReadonlySet<string> = new Set()): Fighter[] {
  /** The sheet of a Pokémon on the field: a character of the party, or an enemy of the encounter. */
  const sheetOf = (id: string): (Build & { nickname?: string | undefined }) | undefined => party.find((member) => member.id === id) ?? fight.enemies.find((sheet) => sheet.id === id)
  const fighters = fight.combatants.map((now): Fighter => {
    const build = sheetOf(now.id)
    const own = build ? pokemonNow(pack, build) : undefined
    // As the engine leaves it: a fall takes away, without a line, what it had turned into and a form such as Zen Mode, while a
    // form that lasts the fight stays (Hero, the crowned ones, Terastal; DECISIONS.md 2.2).
    const form = pack.forms[now.species]
    // Gigantamaxed, it is shown in its Gigantamax form while it is giant (decision 563).
    const gigantamax = now.dynamax?.gigantamax ? gigantamaxFormOf(pack, now.species) : undefined
    const turnedInto: Looks | undefined = gigantamax ?? speciesEntry(pack, now.species) ?? form
    const itself = { name: build?.nickname ?? own?.name[language] ?? now.species, species: turnedInto ?? own, gender: build?.gender ?? ('N' as const) }
    // A form of its own has its own base stats (decision 383); what it turned into by Transform does not change what its sheet works out.
    // A fight form is taken from what the sheet is, its form among it (Galarian Darmanitan's Zen Mode).
    const baseStats = form?.kind === 'fight' && form.from === own?.engineSpecies ? form.baseStats : own?.baseStats
    // While its Illusion holds it is shown as the Pokémon it passes for: that one's name, picture and gender, and its own level.
    const mask = now.disguisedAs === undefined ? undefined : sheetOf(now.disguisedAs)
    const maskSpecies = mask ? pokemonNow(pack, mask) : undefined
    const looks = mask && maskSpecies ? { name: mask.nickname ?? maskSpecies.name[language], species: maskSpecies, gender: mask.gender } : undefined
    return {
      id: now.id,
      side: now.side,
      position: now.position,
      letter: LETTERS.charAt(now.position),
      ...(looks ?? itself),
      ...(looks ? { behind: itself } : {}),
      level: build?.level ?? 1,
      state: now.dead ? 'gone' : now.downed ? 'downed' : 'standing',
      giant: now.dynamax !== undefined || form?.kind === 'enemy',
      stats: build && own && baseStats ? computeStats({ baseStats, fixedHp: own.maxHp, ivs: build.ivs, evs: build.evs, level: build.level, nature: natureOf(pack, build.nature) }) : undefined,
      changed: Object.keys(now.boosts).length > 0 || (fight.field.pokemon[now.id] ?? []).some((effect) => named.has(effect.id)),
      now,
    }
  })
  const rank = (fighter: Fighter): number => (fighter.side === 'players' ? 0 : LETTERS.length) + fighter.position
  return fighters.sort((a, b) => rank(a) - rank(b))
}

/** The looks a fight may yet give a Pokémon (decisions 559 to 565): the Mega, Primal or Ultra form its item or a move brings, and its Gigantamax form. */
export function looksItMayTake(fighter: Fighter, pack: DataPack): SpriteSource[] {
  const { species, item, moves } = fighter.now
  const taken = transformOf(pack, species, item || undefined, moves.map((each) => each.id))
  return [taken, gigantamaxFormOf(pack, species)].filter((looks) => looks !== undefined)
}

/** Whether a one-target move of `from` reaches `to`, by the rules' own geometry: allies beside it, foes facing it. */
export function reaches(from: Fighter, to: Fighter, fighters: readonly Fighter[]): boolean {
  const spot = (fighter: Fighter): Spot => ({ side: fighter.side, position: fighter.position, lineLength: fighters.filter((other) => other.side === fighter.side).length })
  return isAdjacent(spot(from), spot(to))
}

/** Minutes and seconds left on the timer, as a clock shows them. */
export function clockText(milliseconds: number): string {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
