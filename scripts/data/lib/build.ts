/**
 * Builds the game data pack from the pinned engine packages and the pinned
 * PokéAPI tables.
 *
 * Game facts (stats, types, moves, learnsets, Abilities, held items) come from
 * Showdown's data through @pkmn/dex. PokéAPI gives what Showdown lacks: French
 * names, the games' texts, Bag items, base EXP. The project's own table says
 * what each Bag item does.
 *
 * Anything missing or contradictory is collected as a problem; the caller
 * stops the build when there is one. Nothing is dropped or guessed silently.
 */
import { readFile } from 'node:fs/promises'
import { Dex, type Move, type Species, toID } from '@pkmn/dex'
import { Dex as SimDex } from '@pkmn/sim'
import type {
  AbilityData,
  DataPack,
  Evolution,
  FormData,
  Gender,
  GenderFormData,
  ItemData,
  MoveData,
  NatureData,
  SpeciesData,
  SpriteSet,
  StatId,
  TypeData,
} from '../../../src/data/types.ts'
import { LAST_GENERATION, lastNumberOf } from '../../../src/data/generations.ts'
import type { MoveAccess } from '../../../src/game-rules/eligibility.ts'
import { isEligible } from '../../../src/game-rules/eligibility.ts'
import { type LearnsetEntry, mergeStages } from '../../../src/game-rules/learnset.ts'
import { PRIORITY_ATTACKS, PRIORITY_ATTACKS_LEFT_OUT, SCREEN_REMOVING_ATTACKS } from '../../../src/game-rules/class-lists.ts'
import { CLASSES } from '../../../src/game-rules/classes.ts'
import { OWN_ENGINE_ITEMS } from '../../../src/battle/engine/own-items.ts'
import { type BagTable, readBagTable } from './bag-table.ts'
import { gmaxMoveNames, swordShieldText } from './battle-text.ts'
import { type EvolutionRecord, type EvolutionRuling, mapEvolutions, needProblems } from './evolutions.ts'
import { type FormRulings, buildForms, evolutionRecords, sortedForms } from './form-build.ts'
import { formNames } from './form-names.ts'
import { distinctFormNames, localizedNames } from './form-names.ts'
import { femaleFormOf } from './form-sprites.ts'
import { readIconCells } from './icon-index.ts'
import { ROOT, readJson, sha256, stableJson } from './pinned.ts'
import { type PokeapiLock, type Row, ensurePokeapi, readTable } from './pokeapi.ts'
import { playableSpecies } from './roster.ts'
import { type AbilityLeftOut, type LearnsetAddition, abilitiesKept, additionProblems, leftOutProblems, withAdditions } from './species-rulings.ts'
import { type Localized, loadTexts, toId } from './texts.ts'

const STATS: readonly StatId[] = ['hp', 'atk', 'def', 'spa', 'spd', 'spe']
/** PokéAPI's item categories that hold Bag items (kickoff prompt: healing, PP recovery, revival, status cures, X items; decision 75: flutes). */
const BAG_CATEGORIES = ['healing', 'pp-recovery', 'revival', 'status-cures', 'stat-boosts', 'flutes']
/** Left out by owner decisions: 59 (Return, Frustration). */
const EXCLUDED_MOVES = new Set(['return', 'frustration'])
/** Flags under which a move is still a real main-series move (decision 71). */
const REAL_MOVE_FLAGS = new Set([null, 'Past', 'Unobtainable'])
const ALL_ACCESS: readonly MoveAccess[] = ['level-up', 'level-up-tm-tutor-egg']

/** Owner rulings on what the sources lack or disagree on (data-sources/rulings.json). */
interface Rulings extends FormRulings {
  frenchNames?: Partial<Record<'moves' | 'abilities' | 'items' | 'species' | 'natures' | 'types', Record<string, string>>>
  /** Descriptions for things neither source describes, by item id. */
  itemDescriptions?: Record<string, { en: string; fr: string }>
  /** The evolutions the general rules do not cover, by the id of the Pokémon evolved into (decision 382). */
  evolutions?: Record<string, EvolutionRuling>
  /** Moves a species learns by level by the owner's ruling, by its id (decision 397). */
  learnsetAdditions?: Record<string, LearnsetAddition>
  /** An Ability the engine gives a species and the game data leaves out, by the species' id (decision 411). */
  abilitiesLeftOut?: Record<string, AbilityLeftOut>
  /** Items of Denborn's own, which no source has (decisions 562 and 563), by id: their names, descriptions and PokéAPI icon proposed on the board. */
  ownItems?: Record<string, OwnItem>
}

/** An item of Denborn's own. */
export interface OwnItem {
  decision: number
  name: Localized
  description: Localized
  /** PokéAPI's item whose icon it is shown with. */
  icon: string
  holdable: boolean
  gmaxFactor?: true
}

/** The files the app shows, with their checksums (data-sources/sprites.lock.json): Showdown's, PokéAPI's, and the fan pack's converted ones (decision 388). */
interface SpriteLock {
  showdown: { files: Record<string, string> }
  pokeapi: { files: Record<string, string> }
  pack: { files: Record<string, string> }
}

export interface BuildResult {
  pack: DataPack
  problems: string[]
  /** Things worth the owner's eye that do not stop the build. */
  notes: string[]
  lock: PokeapiLock
  /** The forms left out of the game data, each by its decision. */
  formsOut: { id: string; decision: number }[]
}

/** The first level, under each ruling on moves, at which a Pokémon with this learnset would have no move to know. */
function noMoveAt(learnset: readonly LearnsetEntry[]): { access: MoveAccess; level: number }[] {
  return ALL_ACCESS.flatMap((access) => {
    for (let level = 1; level <= 100; level++) if (!learnset.some((move) => isEligible(move, level, access))) return [{ access, level }]
    return []
  })
}

function indexBy(rows: readonly Row[], column: string): Map<string, Row> {
  return new Map(rows.map((row) => [row[column] ?? '', row]))
}

export async function buildDataPack(): Promise<BuildResult> {
  const problems: string[] = []
  const notes: string[] = []
  const lock = await ensurePokeapi()
  const texts = await loadTexts(lock)
  const bagTable: BagTable = await readBagTable()
  const rulings = await readJson<Rulings>(`${ROOT}data-sources/rulings.json`)
  const sprites = await readJson<SpriteLock>(`${ROOT}data-sources/sprites.lock.json`)
  const engineVersion = (await readJson<{ version: string }>(`${ROOT}node_modules/@pkmn/dex/package.json`)).version

  /**
   * Looks a Showdown thing up in a PokéAPI name table by its English name, or by PokéAPI's identifier where the two
   * write the name apart (Showdown's "As One (Glastrier)" is PokéAPI's `as-one-glastrier`), and returns both names.
   */
  async function nameFinder(kind: keyof NonNullable<Rulings['frenchNames']>, table: Parameters<typeof texts.names>[0], idColumn: string, identifiers: readonly Row[] = []) {
    const names = await texts.names(table, idColumn)
    const byEnglish = new Map<string, string>()
    for (const row of identifiers) if (row.identifier && row.id) byEnglish.set(toId(row.identifier), row.id)
    for (const [id, name] of names) if (name.en) byEnglish.set(toId(name.en), id)
    return {
      names,
      /** PokéAPI's row id for a Showdown id, if PokéAPI knows the thing. */
      rowId: (showdownId: string): string | undefined => byEnglish.get(showdownId),
      localized(showdownId: string, english: string, rowId = byEnglish.get(showdownId)): Localized {
        const french = rulings.frenchNames?.[kind]?.[showdownId] ?? (rowId ? names.get(rowId)?.fr : undefined)
        if (!french) problems.push(`No French name for the ${kind.replace(/s$/, '')} "${english}" (${showdownId})`)
        return { en: english, fr: french ?? english }
      },
    }
  }

  // -------------------------------------------------------------------------
  // Species
  // -------------------------------------------------------------------------
  const speciesNames = await texts.names('pokemon_species_names', 'pokemon_species_id')
  const allPokemonRows = await readTable(lock, 'pokemon')
  const pokemonRows = allPokemonRows.filter((row) => row.is_default === '1')
  const baseExp = new Map(pokemonRows.map((row) => [row.species_id ?? '', Number(row.base_experience)]))
  // A form's names and base EXP: PokéAPI's form, found by its identifier or by data-sources/form-names.json.
  const formRows = formNames(await readTable(lock, 'pokemon_forms'), await readTable(lock, 'pokemon_form_names'), texts.language, (await readJson<{ pokeapi: Record<string, string> }>(`${ROOT}data-sources/form-names.json`)).pokeapi)
  const formBaseExp = new Map(allPokemonRows.map((row) => [row.id ?? '', Number(row.base_experience)]))
  const icons = await readIconCells()

  const playable = playableSpecies()
  // One species to a number, none missing: a species the engine lacks, or has twice, would shift everything that goes by number.
  const lastNumber = lastNumberOf(LAST_GENERATION)
  if (playable.length !== lastNumber) problems.push(`Expected ${lastNumber} base species, found ${playable.length}`)
  const playableIds = new Set(playable.map((entry) => entry.id))

  const speciesRows = indexBy(await readTable(lock, 'pokemon_species'), 'id')
  /** The share of each gender of such a species: its earlier stage's in the engine, or PokéAPI's (females in eighths) when it has none. */
  const splitRatio = (entry: Species): { M: number; F: number } | undefined => {
    if (entry.prevo) {
      const earlier = Dex.species.get(entry.prevo)
      return earlier.gender ? undefined : { M: earlier.genderRatio.M, F: earlier.genderRatio.F }
    }
    const rate = Number(speciesRows.get(String(entry.num))?.gender_rate)
    return Number.isInteger(rate) && rate >= 0 && rate <= 8 ? { M: (8 - rate) / 8, F: rate / 8 } : undefined
  }

  // The forms (decision 389), sorted by what the engine says of each; the female forms are built apart, below.
  const source = { all: Dex.species.all(), get: (name: string) => Dex.species.get(name) }
  const femaleForms = new Set(playable.flatMap((entry) => femaleFormOf(entry)?.id ?? []))
  const sorted = sortedForms(source, playableIds, femaleForms, rulings)
  problems.push(...sorted.problems)

  // Evolutions among the Pokémon of the game data, species and forms: one outside it is not an evolution here.
  const records: EvolutionRecord[] = evolutionRecords(source, playable, sorted.forms, sorted.out.map(({ entry }) => entry.species))
  const mapped = mapEvolutions(records, rulings.evolutions ?? {})
  problems.push(...mapped.problems)

  // The owner's rulings on what a Pokémon learns and may have, each answering the engine as it is.
  const additions = rulings.learnsetAdditions ?? {}
  const leftOut = rulings.abilitiesLeftOut ?? {}
  const engineLearnsets = new Map(await Promise.all(Object.keys(additions).map(async (id) => [id, (await Dex.learnsets.get(toID(id))).learnset ?? {}] as const)))
  problems.push(...additionProblems(additions, playableIds, (id) => engineLearnsets.get(id) ?? {}, (move) => Dex.moves.get(move).exists))
  /** A species' Abilities in the engine's order: its two regular places, the hidden one and a special one, when it has them. */
  const engineAbilities = (entry: Species): string[] => [entry.abilities[0], entry.abilities[1], entry.abilities.H, entry.abilities.S].flatMap((name) => (name ? [Dex.abilities.get(name).id] : []))
  problems.push(
    ...leftOutProblems(leftOut, (id) => {
      const entry = playable.find((one) => one.id === id)
      return entry ? engineAbilities(entry) : undefined
    }),
  )

  /** Whether the sprite lock has a file of this name, seen from the front and from behind, in one of Showdown's sets: Showdown's own, or the pack's named as Showdown names them. */
  const pinned = (set: string, file: string): boolean => {
    const extension = set === 'gen5' ? 'png' : 'gif'
    return [`${set}/${file}.${extension}`, `${set}-back/${file}.${extension}`].every((path) => path in sprites.showdown.files || path in sprites.pack.files)
  }
  /** A species: Gen 5 animated sprites first, Showdown's "ani" set for what has none there, nothing for what has neither. */
  const spriteSetOf = (file: string): SpriteSet | null => (pinned('gen5ani', file) ? 'gen5ani' : pinned('ani', file) ? 'ani' : null)
  /** A form (decision 421): Gen 5 animated (Showdown's or the pack's), else a Gen 5 still; never the "ani" set. */
  const formSpriteSetOf = (file: string): SpriteSet | null => (pinned('gen5ani', file) ? 'gen5ani' : pinned('gen5', file) ? 'gen5' : null)

  const species: Record<string, SpeciesData> = {}
  const usedMoves = new Set<string>()
  const usedAbilities = new Set<string>()
  const evolutionItems = new Set<string>()

  for (const entry of playable) {
    const earlierStages: string[] = []
    let prevo: string | undefined = entry.prevo
    while (prevo) {
      const stage = Dex.species.get(prevo)
      earlierStages.push(stage.id)
      prevo = stage.prevo
    }

    const stages = await Promise.all(
      [entry.id, ...earlierStages].map(async (id) => withAdditions((await Dex.learnsets.get(id)).learnset ?? {}, additions[id])),
    )
    const learnset = mergeStages(stages).filter((move) => !EXCLUDED_MOVES.has(move.move))
    for (const move of learnset) usedMoves.add(move.move)

    // The two regular slots, the Hidden Ability and a special one, when the species has them, but one the owner left out,
    // and one in a special place that a form for life has as its only one: it is that form's (Battle Bond, decision 411).
    const special = entry.abilities.S ? Dex.abilities.get(entry.abilities.S).id : undefined
    const ownedByForm = special !== undefined && sorted.forms.some(({ kind, of, entry: form }) => kind === 'life' && of === entry.id && engineAbilities(form.species).join() === special)
    const abilities = abilitiesKept(entry.id, engineAbilities(entry), leftOut).filter((ability) => !(ownedByForm && ability === special))
    for (const id of abilities) usedAbilities.add(id)
    const hiddenId = entry.abilities.H ? Dex.abilities.get(entry.abilities.H).id : undefined
    const hidden = hiddenId !== undefined && abilities.includes(hiddenId) ? hiddenId : undefined

    const evolutions: Evolution[] = mapped.bySource.get(entry.id) ?? []
    for (const evolution of evolutions) {
      for (const need of evolution.needs) {
        if (need.need === 'item') evolutionItems.add(need.item)
        if (need.need === 'anyItem') for (const item of need.items) evolutionItems.add(item)
      }
    }

    // A species the engine splits by gender is of both: its females are its female form (decision 409).
    const female = femaleFormOf(entry)
    const genders: Gender[] = female ? ['M', 'F'] : entry.gender ? [entry.gender] : ['M', 'F']
    const french = rulings.frenchNames?.species?.[entry.id] ?? speciesNames.get(String(entry.num))?.fr
    if (!french) problems.push(`No French name for the species ${entry.name}`)
    const exp = baseExp.get(String(entry.num))
    if (!exp) problems.push(`No base EXP for ${entry.name}`)

    const data: SpeciesData = {
      id: entry.id,
      num: entry.num,
      name: { en: entry.name, fr: french ?? entry.name },
      types: [...entry.types],
      baseStats: { ...entry.baseStats },
      abilities,
      genders,
      baseExp: exp ?? 0,
      tags: [...entry.tags],
      earlierStages,
      evolutions,
      learnset,
      sprite: null,
      femaleSprite: false,
    }
    data.sprite = spriteSetOf(entry.id)
    // Only one that can be female has a female picture: Unown's letter F is drawn as `unown-f`, a female's name.
    if (!data.sprite) problems.push(`No battle sprite pinned for ${entry.name}`)
    else if (genders.includes('F')) data.femaleSprite = pinned(data.sprite, `${entry.id}-f`)
    if (hidden) data.hiddenAbility = hidden
    if (entry.maxHP) data.maxHp = entry.maxHP
    if (entry.cannotDynamax) data.cannotDynamax = true
    if (!entry.gender) data.genderRatio = { M: entry.genderRatio.M, F: entry.genderRatio.F }
    else if (female) {
      // The engine gives the male form all of it: the share is its earlier stage's, or PokéAPI's when it has none.
      const ratio = splitRatio(entry)
      if (ratio) data.genderRatio = ratio
      else problems.push(`No share of each gender for ${entry.name}, which the engine splits by gender`)
    }
    species[entry.id] = data

    for (const problem of noMoveAt(learnset)) problems.push(`${entry.name} has no eligible move at level ${problem.level} under "${problem.access}"`)
  }

  // -------------------------------------------------------------------------
  // The female forms of the species the engine splits by gender (decision 409)
  // -------------------------------------------------------------------------
  const genderForms: Record<string, GenderFormData> = {}
  for (const entry of playable) {
    const form = femaleFormOf(entry)
    const own = species[entry.id]
    if (!form || !own) continue
    if ((form.evos ?? []).length > 0 || (form.prevo !== '' && form.prevo !== entry.prevo)) problems.push(`The female form of ${entry.name} evolves otherwise than its species, which the game data does not follow`)
    const stages = await Promise.all([form.id, ...own.earlierStages].map(async (id) => withAdditions((await Dex.learnsets.get(toID(id))).learnset ?? {}, additions[id])))
    const learnset = mergeStages(stages).filter((move) => !EXCLUDED_MOVES.has(move.move))
    for (const move of learnset) usedMoves.add(move.move)
    const abilities = abilitiesKept(form.id, engineAbilities(form), leftOut)
    for (const id of abilities) usedAbilities.add(id)
    const hiddenId = form.abilities.H ? Dex.abilities.get(form.abilities.H).id : undefined
    // It is drawn with its species' female pictures.
    if (!own.femaleSprite) problems.push(`No female picture pinned for ${entry.name}, which its female form is drawn with`)
    const row = formRows.rowOf(form.id)
    const named = localizedNames(row, form.name)
    if (named.missing.length > 0) problems.push(`PokéAPI has no ${named.missing.join(' or ')} name for the female form of ${entry.name}`)
    const data: GenderFormData = {
      kind: 'gender',
      id: form.id,
      of: entry.id,
      num: entry.num,
      name: named.name,
      formName: named.formName,
      iconCell: icons.cells[form.id] ?? entry.num,
      gender: 'F',
      types: [...form.types],
      baseStats: { ...form.baseStats },
      abilities,
      learnset,
      sprite: own.sprite,
      femaleSprite: own.femaleSprite,
      spriteFile: entry.id,
    }
    if (hiddenId !== undefined && abilities.includes(hiddenId)) data.hiddenAbility = hiddenId
    genderForms[form.id] = data
    for (const problem of noMoveAt(learnset)) problems.push(`The female form of ${entry.name} has no eligible move at level ${problem.level} under "${problem.access}"`)
  }

  // -------------------------------------------------------------------------
  // Every other form (decision 389): for life, of looks only, changed, given by an item or a move, brought by a fight
  // -------------------------------------------------------------------------
  // Decision 394: an item that exists only to give a form is in, "past" or not; a Z-Crystal gives nothing in Denborn, but the
  // Ultranecrozium Z, which an Ultra Burst needs (decision 566). The Mega Stones and the orbs come in with their forms (decisions 564, 565).
  const formItems = new Set(
    sorted.forms
      .filter(({ kind, transform }) => kind === 'item' || transform !== undefined)
      .flatMap(({ entry, transform }) => [...(entry.requiredItems ?? []), ...(entry.requiredItem ? [entry.requiredItem] : [])].map((name) => ({ item: Dex.items.get(name), transform })))
      .filter(({ item, transform }) => item.exists && (!item.zMove || transform === 'ultra'))
      .map(({ item }) => item.id),
  )
  const heldItems = Dex.items.all().filter((entry) => entry.exists && !entry.isPokeball && (!entry.isNonstandard || formItems.has(entry.id)))
  problems.push(...formRows.problems(new Set([...sorted.forms.map(({ entry }) => entry.id), ...femaleForms])))
  const built = buildForms({
    source,
    sorted: sorted.forms,
    evolutions: mapped.bySource,
    names: formRows,
    baseExp: formBaseExp,
    iconCells: icons.cells,
    sheetCells: icons.sheetCells,
    // A ruling adding a move to a species (decision 397) is its own: no form of Stantler is in.
    fullLearnset: (id) => SimDex.species.getFullLearnset(SimDex.species.get(id).id).map((data) => data.learnset),
    abilitiesOf: (entry) => {
      const abilities = abilitiesKept(entry.id, engineAbilities(entry), leftOut)
      const hidden = entry.abilities.H ? Dex.abilities.get(entry.abilities.H).id : undefined
      return { abilities, ...(hidden !== undefined && abilities.includes(hidden) ? { hidden } : {}) }
    },
    speciesLearnset: (id) => species[id]?.learnset,
    spriteSetOf: formSpriteSetOf,
    pinned,
    items: new Set(heldItems.map((item) => item.id)),
    rulings,
    excludedMoves: EXCLUDED_MOVES,
  })
  problems.push(...built.problems)
  notes.push(...built.notes)
  for (const move of built.usedMoves) usedMoves.add(move)
  for (const ability of built.usedAbilities) usedAbilities.add(ability)
  const named = distinctFormNames(Object.values(built.forms))
  if (named.renamed.length > 0) notes.push(`Forms named by their whole name, their own being another form's: ${named.renamed.join(', ')}`)
  const forms: Record<string, FormData> = { ...genderForms, ...Object.fromEntries(named.forms.map((form) => [form.id, form])) }
  for (const form of Object.values(built.forms)) {
    if ((form.kind === 'life' || form.kind === 'change') && form.learnset) {
      for (const problem of noMoveAt(form.learnset)) problems.push(`The form ${form.name.en} has no eligible move at level ${problem.level} under "${problem.access}"`)
    }
  }

  // -------------------------------------------------------------------------
  // Moves
  // -------------------------------------------------------------------------
  const moveNames = await nameFinder('moves', 'move_names', 'move_id')
  const moveTexts = await texts.flavor('move_flavor_text', 'move_id')
  // The G-Max Moves (decision 559) are named in Sword and Shield's own text, which PokéAPI's tables do not reach.
  const gmaxNames = gmaxMoveNames(await swordShieldText())

  const inSupplement = (move: Move): boolean =>
    move.exists &&
    move.num > 0 &&
    !move.isZ &&
    !move.isMax &&
    REAL_MOVE_FLAGS.has(move.isNonstandard ?? null) &&
    !EXCLUDED_MOVES.has(move.id) &&
    move.id !== 'struggle' &&
    // Hidden Power is one move; Showdown's typed variants are not separate moves.
    !(move.id.startsWith('hiddenpower') && move.id !== 'hiddenpower')

  const moves: Record<string, MoveData> = {}
  const supplement = Dex.moves.all().filter(inSupplement)
  // The Max Moves a Dynamax turns every move into, and the G-Max Moves, are named in a fight (decision 559); never in the supplement.
  const maxMoves = Dex.moves.all().filter((move) => move.exists && move.isMax)
  const moveIds = [...new Set([...usedMoves, ...supplement.map((move) => move.id), ...maxMoves.map((move) => move.id)])].sort()
  for (const id of moveIds) {
    const move = Dex.moves.get(id)
    if (!move.exists) {
      problems.push(`A learnset refers to the move "${id}", which the engine does not have`)
      continue
    }
    const rowId = moveNames.rowId(id)
    const text = rowId ? moveTexts.get(rowId) : undefined
    if (!text?.fr) notes.push(`No French in-game text for the move ${move.name}; its description falls back to English`)
    const english = move.shortDesc || move.desc
    if (!english) problems.push(`No description for the move ${move.name}`)
    moves[id] = {
      id,
      name: typeof move.isMax === 'string' && gmaxNames.has(move.name) ? { en: move.name, fr: gmaxNames.get(move.name) ?? move.name } : moveNames.localized(id, move.name),
      description: { en: english, fr: text?.fr ?? english },
      type: move.type,
      category: move.category,
      power: move.basePower,
      accuracy: move.accuracy,
      pp: move.pp,
      fixedPp: Boolean(move.noPPBoosts),
      priority: move.priority,
      target: move.target,
      supplement: inSupplement(move),
    }
    const sim = SimDex.moves.get(id)
    const same =
      sim.type === move.type &&
      sim.category === move.category &&
      sim.basePower === move.basePower &&
      sim.accuracy === move.accuracy &&
      sim.pp === move.pp &&
      sim.priority === move.priority &&
      sim.target === move.target
    if (!same) problems.push(`The move ${move.name} differs between @pkmn/dex and @pkmn/sim`)
  }

  // -------------------------------------------------------------------------
  // Abilities
  // -------------------------------------------------------------------------
  const abilityNames = await nameFinder('abilities', 'ability_names', 'ability_id', await readTable(lock, 'abilities'))
  const abilityTexts = await texts.flavor('ability_flavor_text', 'ability_id')
  const abilities: Record<string, AbilityData> = {}
  for (const id of [...usedAbilities].sort()) {
    const ability = Dex.abilities.get(id)
    if (!ability.exists) {
      problems.push(`A species refers to the Ability "${id}", which the engine does not have`)
      continue
    }
    const rowId = abilityNames.rowId(id)
    const text = rowId ? abilityTexts.get(rowId) : undefined
    if (!text?.fr) notes.push(`No French in-game text for the Ability ${ability.name}; its description falls back to English`)
    const english = ability.shortDesc || ability.desc
    abilities[id] = {
      id,
      name: abilityNames.localized(id, ability.name),
      description: { en: english, fr: text?.fr ?? english },
    }
  }

  for (const entry of playable) {
    const sim = SimDex.species.get(entry.id)
    const same =
      sim.types.join() === entry.types.join() &&
      STATS.every((stat) => sim.baseStats[stat] === entry.baseStats[stat]) &&
      Object.values(sim.abilities).join() === Object.values(entry.abilities).join()
    if (!same) problems.push(`The species ${entry.name} differs between @pkmn/dex and @pkmn/sim`)
  }

  // -------------------------------------------------------------------------
  // Items
  // -------------------------------------------------------------------------
  const itemRows = await readTable(lock, 'items')
  const itemByIdentifier = indexBy(itemRows, 'identifier')
  const categories = indexBy(await readTable(lock, 'item_categories'), 'id')
  const itemNames = await nameFinder('items', 'item_names', 'item_id')
  const itemTexts = await texts.flavor('item_flavor_text', 'item_id')
  const englishProse = new Set(
    (await readTable(lock, 'item_prose')).filter((row) => row.local_language_id === texts.language.en).map((row) => row.item_id),
  )
  const items: Record<string, ItemData> = {}

  // Held items and Berries: Showdown's, without Poké Balls and without anything it flags as nonstandard but what gives a form.
  for (const item of heldItems) {
    const rowId = itemNames.rowId(item.id)
    const text = rowId ? itemTexts.get(rowId) : undefined
    const english = item.shortDesc || item.desc
    const icon = SimDex.items.get(item.id).spritenum
    if (icon === undefined) problems.push(`No icon number for the item ${item.name}`)
    if (!text?.fr) notes.push(`No French in-game text for the item ${item.name}; its description falls back to English`)
    items[item.id] = {
      id: item.id,
      name: itemNames.localized(item.id, item.name),
      description: { en: english, fr: text?.fr ?? english },
      icon: { from: 'showdown', index: icon ?? 0 },
      holdable: true,
      berry: Boolean(item.isBerry),
    }
  }

  /** Adds or completes an item that comes from PokéAPI's tables. */
  function pokeapiItem(identifier: string): ItemData | undefined {
    const row = itemByIdentifier.get(identifier)
    if (!row?.id) {
      problems.push(`data-sources/bag-effects.json names "${identifier}", which PokéAPI does not have`)
      return undefined
    }
    const names = itemNames.names.get(row.id)
    if (!names?.en) {
      problems.push(`No English name for PokéAPI's item "${identifier}"`)
      return undefined
    }
    const id = toId(names.en)
    const existing = items[id]
    if (existing) return existing
    const text = rulings.itemDescriptions?.[id] ?? itemTexts.get(row.id)
    if (!text?.en) problems.push(`No English description for the item ${names.en}`)
    if (!text?.fr) problems.push(`No French description for the item ${names.en}`)
    if (!(`sprites/items/${identifier}.png` in sprites.pokeapi.files)) problems.push(`No icon pinned for the item ${names.en}`)
    const created: ItemData = {
      id,
      name: itemNames.localized(id, names.en, row.id),
      // Showdown has no such item, so both languages use the games' own text.
      description: { en: text?.en ?? '', fr: text?.fr ?? text?.en ?? '' },
      icon: { from: 'pokeapi', file: identifier },
      holdable: false,
      berry: false,
    }
    items[id] = created
    return created
  }

  for (const [identifier, effect] of Object.entries(bagTable.effects)) {
    const item = pokeapiItem(identifier)
    if (item) item.bag = effect
  }
  for (const identifier of bagTable.reusable) {
    const item = pokeapiItem(identifier)
    if (!item?.bag) problems.push(`"${identifier}" is listed as reusable but has no Bag effect`)
    else item.reusable = true
  }
  for (const [identifier, ppUps] of Object.entries(bagTable.ppUps)) {
    const item = pokeapiItem(identifier)
    if (item) item.ppUps = ppUps
  }
  // The items only an evolution has a use for come from PokéAPI's tables: each must be one an evolution spends.
  for (const identifier of bagTable.evolution) {
    const item = pokeapiItem(identifier)
    if (item && !evolutionItems.has(item.id)) problems.push(`data-sources/bag-effects.json lists "${identifier}" as an evolution's item, but no evolution spends it`)
  }
  for (const id of evolutionItems) {
    const item = items[id]
    if (item) item.evolution = true
    else problems.push(`An evolution spends the item "${id}", which is not in the pack`)
  }

  // Denborn's own items (decisions 562 and 563): a held one must be the engine's too, through Denborn's mod.
  for (const [id, own] of Object.entries(rulings.ownItems ?? {})) {
    if (items[id]) problems.push(`The item of Denborn's own "${id}" (decision ${own.decision}) has the id of an item the sources have`)
    if (!(`sprites/items/${own.icon}.png` in sprites.pokeapi.files)) problems.push(`No icon pinned for the item of Denborn's own ${own.name.en} (${own.icon})`)
    if (own.holdable && !(id in OWN_ENGINE_ITEMS)) problems.push(`The held item of Denborn's own ${own.name.en} is not one the engine knows (src/battle/engine/own-items.ts)`)
    items[id] = {
      id,
      name: own.name,
      description: own.description,
      icon: { from: 'pokeapi', file: own.icon },
      holdable: own.holdable,
      berry: false,
      ...(own.gmaxFactor ? { gmaxFactor: true } : {}),
    }
  }

  // Every item of the Bag categories is either given an effect or left out for a stated reason.
  for (const row of itemRows) {
    const category = categories.get(row.category_id ?? '')?.identifier ?? ''
    const identifier = row.identifier ?? ''
    if (!BAG_CATEGORIES.includes(category)) continue
    const listed = identifier in bagTable.effects || identifier in bagTable.excluded
    if (!listed) problems.push(`The ${category} item "${identifier}" has neither an effect nor a reason to be left out`)
    if (identifier in bagTable.effects && !englishProse.has(row.id)) {
      problems.push(`"${identifier}" has an effect although PokéAPI has no English effect text for it`)
    }
  }

  // -------------------------------------------------------------------------
  // Natures, types, stat names
  // -------------------------------------------------------------------------
  const natureNames = await nameFinder('natures', 'nature_names', 'nature_id')
  const natures: Record<string, NatureData> = {}
  for (const nature of Dex.natures.all()) {
    const data: NatureData = { id: nature.id, name: natureNames.localized(nature.id, nature.name) }
    if (nature.plus && nature.minus) {
      data.plus = nature.plus
      data.minus = nature.minus
    }
    natures[nature.id] = data
  }

  const typeNames = await nameFinder('types', 'type_names', 'type_id')
  const MULTIPLIER = [1, 2, 0.5, 0]
  // Stellar is not listed as a type (kickoff prompt).
  const typeList = Dex.types.all().filter((type) => type.id !== 'stellar' && !type.isNonstandard)
  const types: Record<string, TypeData> = {}
  for (const attacker of typeList) {
    const against: Record<string, number> = {}
    for (const defender of typeList) {
      const multiplier = MULTIPLIER[defender.damageTaken[attacker.name] ?? 0] ?? 1
      if (multiplier !== 1) against[defender.id] = multiplier
    }
    types[attacker.id] = { id: attacker.id, name: typeNames.localized(attacker.id, attacker.name), against }
  }

  const statRows = indexBy(await readTable(lock, 'stats'), 'identifier')
  const statTexts = await texts.names('stat_names', 'stat_id')
  const POKEAPI_STAT: Record<StatId, string> = {
    hp: 'hp',
    atk: 'attack',
    def: 'defense',
    spa: 'special-attack',
    spd: 'special-defense',
    spe: 'speed',
  }
  const statNames = {} as Record<StatId, Localized>
  for (const stat of STATS) {
    const names = statTexts.get(statRows.get(POKEAPI_STAT[stat])?.id ?? '')
    if (!names?.en || !names.fr) problems.push(`No name for the stat ${stat}`)
    statNames[stat] = { en: names?.en ?? stat, fr: names?.fr ?? stat }
  }

  // -------------------------------------------------------------------------
  // References, then the version
  // -------------------------------------------------------------------------
  const known = {
    moveTypes: Object.fromEntries(Object.values(moves).map((move) => [move.id, move.type])),
    items: new Set(Object.keys(items)),
    species: new Set(Object.keys(species)),
    types: new Set(Object.keys(types)),
    abilities: new Set(Object.keys(abilities)),
    natures: new Set(Object.keys(natures)),
  }
  // Species and forms alike: what each learns, may have and evolves into is in the game data, and each need can be met.
  const evolving = [
    ...Object.values(species).map((entry) => ({ name: entry.name.en, learnset: entry.learnset, abilities: entry.abilities, evolutions: entry.evolutions })),
    ...Object.values(built.forms).flatMap((form) => {
      if (form.kind === 'fight' || form.kind === 'gender' || form.kind === 'gigantamax') return []
      if (form.kind === 'looks') return [{ name: form.name.en, learnset: species[form.of]?.learnset ?? [], abilities: [], evolutions: form.evolutions }]
      return [{ name: form.name.en, learnset: form.learnset ?? species[form.of]?.learnset ?? [], abilities: form.abilities, evolutions: form.evolutions }]
    }),
  ]
  for (const entry of evolving) {
    for (const move of entry.learnset) if (!moves[move.move]) problems.push(`${entry.name}: unknown move ${move.move}`)
    for (const ability of entry.abilities) if (!abilities[ability]) problems.push(`${entry.name}: unknown Ability ${ability}`)
    for (const evolution of entry.evolutions) {
      if (!species[evolution.to]) problems.push(`${entry.name}: unknown evolution ${evolution.to}`)
      if (evolution.form !== undefined && forms[evolution.form]?.of !== evolution.to) problems.push(`${entry.name}: unknown form ${evolution.form} of ${evolution.to}`)
      for (const need of evolution.needs) problems.push(...needProblems(need, { ...known, name: entry.name, learnset: entry.learnset }))
    }
  }

  for (const sheet of ['pokemonicons-sheet.png', 'itemicons-sheet.png']) {
    if (!(sheet in sprites.showdown.files)) problems.push(`The icon sheet ${sheet} is not pinned`)
  }
  // Type labels are drawn by the app (decision 85): each type needs its two colours among the design tokens.
  const tokens = await readFile(`${ROOT}src/ui/tokens.css`, 'utf8')
  for (const type of Object.values(types)) {
    for (const token of [`--dn-type-${type.id}:`, `--dn-type-${type.id}-shade:`]) {
      if (!tokens.includes(token)) problems.push(`src/ui/tokens.css has no ${token.slice(0, -1)} for the type ${type.name.en}`)
    }
  }

  // The classes (decisions 610 to 665) name moves, Abilities and items of the games: every mark and every move a class
  // opens must be in the game data, the item it suggests held one that can be held, and the rest of what it gives items
  // that do something from a Bag.
  for (const own of Object.values(CLASSES)) {
    for (const id of [...(own.marks?.moves ?? []), ...own.opens]) if (!moves[id]) problems.push(`The class ${own.id} names the move "${id}", which the game data does not have`)
    for (const id of own.marks?.abilities ?? []) if (!abilities[id]) problems.push(`The class ${own.id} names the Ability "${id}", which the game data does not have`)
    if (!items[own.held]?.holdable) problems.push(`The class ${own.id} suggests holding "${own.held}", which cannot be held`)
    for (const stack of own.bag) if (!items[stack.item]?.bag) problems.push(`The class ${own.id} gives "${stack.item}", which does nothing used from a Bag`)
    // Its mark is drawn by the app (decision 310): it needs its two colours among the design tokens.
    for (const token of [`--dn-class-${own.id}:`, `--dn-class-${own.id}-shade:`]) {
      if (!tokens.includes(token)) problems.push(`src/ui/tokens.css has no ${token.slice(0, -1)} for the class ${own.id}`)
    }
  }
  for (const id of SCREEN_REMOVING_ATTACKS) if (!moves[id]) problems.push(`The screen-removing attack "${id}" is not in the game data`)
  // What a priority attack is, is said by a list (decision 650): a move the list should name and does not is the owner's to rule.
  const priorityAttacks: readonly string[] = PRIORITY_ATTACKS
  const ruledOut: readonly string[] = PRIORITY_ATTACKS_LEFT_OUT
  for (const move of Object.values(moves)) {
    const isOne = move.priority > 0 && move.category !== 'Status'
    if (isOne && !priorityAttacks.includes(move.id) && !ruledOut.includes(move.id)) {
      problems.push(`${move.name.en} has priority ${move.priority} and is not a Status move: src/game-rules/class-lists.ts must say whether it is a priority attack (decision 650)`)
    }
    if (!isOne && priorityAttacks.includes(move.id)) problems.push(`${move.name.en} is listed as a priority attack, but its priority is ${move.priority} and its category ${move.category}`)
  }

  const content = { species, forms, moves, abilities, items, natures, types, statNames }
  const pack: DataPack = {
    version: `${engineVersion}+pokeapi.${lock.commit.slice(0, 7)}+${sha256(new TextEncoder().encode(stableJson(content, 0))).slice(0, 8)}`,
    sources: { engine: engineVersion, pokeapi: lock.commit },
    ...content,
  }
  return { pack, problems, notes: [...new Set(notes)], lock, formsOut: sorted.out.map(({ entry, decision }) => ({ id: entry.id, decision })).sort((a, b) => (a.id < b.id ? -1 : 1)) }
}
