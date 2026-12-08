/**
 * The forms of the game data (decision 389), built from the engine's records
 * as `sortForms` sorts them: how each evolves, what each is, and what of it a
 * screen shows (its names, its icon, its sprites' files). The species are
 * built beside them (build.ts); a female form, which follows the gender
 * (decision 409), is built there too.
 */
import type { Species } from '@pkmn/dex'
import type { ChangeFormData, Evolution, FormData, Gender, SpriteSet, StatId } from '../../../src/data/types.ts'
import { type LearnsetEntry, mergeStages } from '../../../src/game-rules/learnset.ts'
import type { EvolutionRecord } from './evolutions.ts'
import { type FormNames, localizedNames } from './form-names.ts'
import { type FormKind, type SortRecord, type SortedForm, formSpriteFile, lookSpriteFile, sortForms } from './forms.ts'
import type { EnemyFormRuling, FightFormRuling, FormOutRuling } from './forms.ts'
import { toId } from './texts.ts'

/** The engine's records, as far as the forms go. */
export interface FormSource {
  /** Every record the engine has, and one for each form that only looks different, which it makes when asked. */
  all: readonly Species[]
  get(name: string): Species
}

/** A fusion's partners (decision 393), by the form's id: the species one of which must be in the party. */
export interface PartnerRuling {
  decision: number
  partners: string[]
}

/** The looks the item an evolution spends gives (decision 427), by the species' id: PokéAPI's forms of it, one for each item. */
export interface SpentLooksRuling {
  decision: number
}

/**
 * The moves a change teaches that the engine does not mark (decision 434), by the id of the form changed into, or of the
 * Pokémon a form goes back to: Black Kyurem's Freeze Shock and Fusion Bolt, Rotom's Thunder Shock.
 */
export interface FormMovesRuling {
  decision: number
  moves: string[]
  /** Where the games say so. */
  source: string
}

export interface FormRulings {
  fightForms?: Readonly<Record<string, FightFormRuling>>
  formsOut?: Readonly<Record<string, FormOutRuling>>
  enemyForms?: Readonly<Record<string, EnemyFormRuling>>
  formMoves?: Readonly<Record<string, FormMovesRuling>>
  partners?: Readonly<Record<string, PartnerRuling>>
  spentLooks?: Readonly<Record<string, SpentLooksRuling>>
}

/** A form as sorted, with what the engine says of it. */
export type Sorted = SortedForm<SortRecord & { species: Species }>

/** The forms of the species given, sorted; the female forms are built apart and left out here. */
export function sortedForms(source: FormSource, species: ReadonlySet<string>, femaleForms: ReadonlySet<string>, rulings: FormRulings) {
  const records = new Map<string, Species>()
  for (const entry of source.all) if (entry.forme && species.has(toId(entry.baseSpecies)) && !femaleForms.has(entry.id)) records.set(entry.id, entry)
  // The forms that only look different are made by the engine when asked; some are records of their own too.
  const cosmetic = new Set<string>()
  for (const entry of source.all) {
    if (entry.forme || !species.has(entry.id)) continue
    for (const name of entry.cosmeticFormes ?? []) {
      const form = source.get(name)
      cosmetic.add(form.id)
      if (!records.has(form.id)) records.set(form.id, form)
    }
  }
  const sortable = [...records.values()].map((entry) => ({
    id: entry.id,
    baseSpecies: entry.baseSpecies,
    forme: entry.forme,
    battleOnly: entry.battleOnly,
    requiredAbility: entry.requiredAbility,
    requiredMove: entry.requiredMove,
    requiredItem: entry.requiredItem,
    requiredItems: entry.requiredItems,
    changesFrom: entry.changesFrom,
    isMega: entry.isMega,
    isPrimal: entry.isPrimal,
    isNonstandard: entry.isNonstandard,
    cosmetic: cosmetic.has(entry.id),
    species: entry,
  }))
  return sortForms(sortable, species, rulings, femaleForms)
}

/** The kinds a Pokémon keeps on its sheet, which evolve as a Pokémon does. */
const KEPT: readonly FormKind[] = ['life', 'looks', 'change']

/**
 * The engine's evolutions among the Pokémon of the game data, species and
 * forms. A species evolves as the engine lists (`evos`), and into the forms
 * whose earlier stage it is said to be; but a form named like one that only
 * looks different of its own (Wormadam's Sandy Cloak, beside Burmy's) is that
 * form's. A form that only looks different evolves into the form of the same
 * name, where there is one, else as its species does (Burmy's Sandy Cloak into
 * Wormadam's, or Mothim). Any other form evolves as the engine lists. A form
 * left out keeps its records, for a ruling to move them (decision 424).
 */
export function evolutionRecords(source: FormSource, species: readonly Species[], sorted: readonly Sorted[], out: readonly Species[]): EvolutionRecord[] {
  const kept = new Map(sorted.filter((form) => KEPT.includes(form.kind)).map((form) => [form.entry.id, form]))
  const speciesIds = new Set<string>(species.map((entry) => entry.id))
  const inData = (id: string): boolean => speciesIds.has(id) || kept.has(id)
  /** The species and forms whose earlier stage the engine says this is, beyond its own list. */
  const byPrevo = new Map<string, string[]>()
  for (const entry of source.all) {
    if (!entry.prevo || !inData(entry.id)) continue
    const prevo = toId(entry.prevo)
    byPrevo.set(prevo, [...(byPrevo.get(prevo) ?? []), entry.id])
  }
  const looksOf = (speciesId: string, forme: string): string | undefined =>
    [...kept.values()].find((form) => form.of === speciesId && form.kind === 'looks' && form.entry.forme === forme)?.entry.id
  const formOf = (speciesId: string, forme: string): string | undefined => [...kept.values()].find((form) => form.of === speciesId && form.entry.forme === forme)?.entry.id

  const record = (from: Species, to: Species): EvolutionRecord => {
    const made: EvolutionRecord = { from: from.id, to: to.id, fromName: from.name, toName: to.name }
    const toSpecies = toId(to.baseSpecies)
    if (toSpecies !== to.id) made.toSpecies = toSpecies
    if (to.evoType) made.evoType = to.evoType
    if (to.evoLevel) made.evoLevel = to.evoLevel
    if (to.evoItem) made.evoItem = to.evoItem
    if (to.evoMove) made.evoMove = to.evoMove
    if (to.evoCondition) made.evoCondition = to.evoCondition
    if (from.gender) made.fromGender = from.gender
    if (to.gender) made.toGender = to.gender
    return made
  }
  /** What a species becomes: its list and those said to come from it, less what one of its forms of looks only has. */
  const speciesTargets = (entry: Species): Species[] => {
    const names = new Set([...(entry.evos ?? []).map((name) => toId(name)), ...(byPrevo.get(entry.id) ?? [])])
    return [...names].map((id) => source.get(id)).filter((to) => inData(to.id) && !(to.forme && looksOf(entry.id, to.forme)))
  }

  const records: EvolutionRecord[] = []
  for (const entry of species) for (const to of speciesTargets(entry)) records.push(record(entry, to))
  for (const form of kept.values()) {
    const entry = form.entry.species
    if (form.kind === 'looks') {
      // As its species does, into the form of the same name where the Pokémon it becomes has one.
      const base = source.get(form.of)
      for (const to of speciesTargets(base)) {
        if (to.forme) continue
        const same = formOf(to.id, entry.forme)
        records.push(record(entry, same ? source.get(same) : to))
      }
      continue
    }
    for (const name of entry.evos ?? []) {
      const to = source.get(name)
      if (inData(to.id)) records.push(record(entry, to))
    }
  }
  for (const entry of out) {
    for (const name of entry.evos ?? []) {
      const to = source.get(name)
      if (inData(to.id)) records.push(record(entry, to))
    }
  }
  return records
}

/** What the forms are built from, besides the engine's records. */
export interface FormContext {
  source: FormSource
  sorted: readonly Sorted[]
  /** Each Pokémon's evolutions, by its id. */
  evolutions: ReadonlyMap<string, Evolution[]>
  names: FormNames
  /** Base EXP by PokéAPI's id of a Pokémon. */
  baseExp: ReadonlyMap<string, number>
  /** Where a form's icon is in the sheet, by its id; the number of cells the sheet holds. */
  iconCells: Readonly<Record<string, number>>
  sheetCells: number
  /** The learnsets a form learns from, by the engine's own chain (`getFullLearnset`): its own, then those it inherits. */
  fullLearnset(id: string): readonly Readonly<Record<string, readonly string[]>>[]
  /** A Pokémon's Abilities as the game data keeps them, and its Hidden Ability. */
  abilitiesOf(entry: Species): { abilities: string[]; hidden?: string }
  /** The species' own learnset, which a form whose learnset is the same leaves out. */
  speciesLearnset(id: string): readonly LearnsetEntry[] | undefined
  spriteSetOf(file: string): SpriteSet | null
  pinned(set: string, file: string): boolean
  /** The items of the game data, by id, and whether one is a Z-Crystal, which nothing in Denborn uses. */
  items: ReadonlySet<string>
  rulings: FormRulings
  /** The moves a learnset may not hold (decision 59). */
  excludedMoves: ReadonlySet<string>
}

export interface BuiltForms {
  forms: Record<string, FormData>
  problems: string[]
  notes: string[]
  usedMoves: Set<string>
  usedAbilities: Set<string>
}

const STATS: readonly StatId[] = ['hp', 'atk', 'def', 'spa', 'spd', 'spe']
const statsOf = (entry: Species): Record<StatId, number> => Object.fromEntries(STATS.map((stat) => [stat, entry.baseStats[stat]])) as Record<StatId, number>
const sameLearnset = (a: readonly LearnsetEntry[], b: readonly LearnsetEntry[] | undefined): boolean => JSON.stringify(a) === JSON.stringify(b)

/** The engine's source of a move a form's change teaches (decision 434), in the form's own learnset: "R", which a species' own learnset uses for special breeding (decision 72). */
const TAUGHT = /^\d+R$/

/** The moves a learnset's sources say a change teaches, and the learnset without those sources. */
function taughtApart(own: Readonly<Record<string, readonly string[]>>): { taught: string[]; rest: Record<string, string[]> } {
  const taught: string[] = []
  const rest: Record<string, string[]> = {}
  for (const [move, sources] of Object.entries(own)) {
    if (sources.some((source) => TAUGHT.test(source))) taught.push(move)
    const others = sources.filter((source) => !TAUGHT.test(source))
    if (others.length > 0) rest[move] = others
  }
  return { taught, rest }
}

/** Its earlier stages, nearest first, by the engine's records. */
function earlierStagesOf(source: FormSource, entry: Species): string[] {
  const stages: string[] = []
  let prevo = entry.prevo
  while (prevo) {
    const stage = source.get(prevo)
    stages.push(stage.id)
    prevo = stage.prevo
  }
  return stages
}

/** How a Mega Evolution, a Primal Reversion or an Ultra Burst is taken: the items of the game data that bring it, or the move known that does. */
function transformOf(form: Sorted, entry: Species, items: ReadonlySet<string>): { by: 'mega' | 'primal' | 'ultra'; items: string[]; move?: string } | undefined {
  if (!form.transform) return undefined
  const named = [...(entry.requiredItems ?? []), ...(entry.requiredItem ? [entry.requiredItem] : [])].map((item) => toId(item))
  return {
    by: form.transform,
    items: named.filter((item, at, all) => all.indexOf(item) === at && items.has(item)),
    ...(entry.requiredMove ? { move: toId(entry.requiredMove) } : {}),
  }
}

/** Every form of the game data, but the female ones. */
export function buildForms(context: FormContext): BuiltForms {
  const { source, sorted, names, rulings } = context
  const problems: string[] = []
  const notes: string[] = []
  const usedMoves = new Set<string>()
  const usedAbilities = new Set<string>()
  const forms: Record<string, FormData> = {}

  /** What every form has: its names, its icon, its sprites. */
  const common = (entry: Species, of: string, spriteFile: string) => {
    const row = names.rowOf(entry.id)
    const named = localizedNames(row, entry.name)
    if (named.missing.includes('en')) notes.push(`PokéAPI has no name for the form ${entry.name}: it goes by the engine's`)
    else if (named.missing.includes('fr')) notes.push(`No French name for the form ${entry.name}; it falls back to English`)
    const own = context.iconCells[entry.id]
    if (own === undefined) notes.push(`Showdown's icon sheet has no icon of its own for ${entry.name}: it shows its species'`)
    const iconCell = own ?? entry.num
    if (iconCell >= context.sheetCells) problems.push(`The icon of ${entry.name} is cell ${iconCell}, outside the pinned sheet`)
    const sprite = context.spriteSetOf(spriteFile)
    if (!sprite) problems.push(`No battle sprite pinned for the form ${entry.name} (${spriteFile})`)
    return { id: entry.id, of, num: entry.num, name: named.name, formName: named.formName, types: [...entry.types], baseStats: statsOf(entry), sprite, femaleSprite: sprite !== null && context.pinned(sprite, `${spriteFile}-f`), spriteFile, iconCell }
  }

  /** All a form a Pokémon may be is, as a species is. */
  const pokemon = (form: Sorted, row: ReturnType<FormNames['rowOf']>) => {
    const entry = form.entry.species
    // A form that can be changed has the moves its change teaches apart from those it learns (decision 434); they are no egg moves.
    const [own = {}, ...inherited] = context.fullLearnset(entry.id)
    const apart = form.kind === 'change' ? taughtApart(own) : { taught: [], rest: own }
    const learnset = mergeStages([apart.rest, ...inherited]).filter((move) => !context.excludedMoves.has(move.move))
    for (const move of learnset) usedMoves.add(move.move)
    const { abilities, hidden } = context.abilitiesOf(entry)
    for (const id of abilities) usedAbilities.add(id)
    const exp = row ? context.baseExp.get(row.pokemonId) : undefined
    if (!exp) notes.push(`No base EXP for the form ${entry.name}: its species' stands`)
    const genders: Gender[] = entry.gender ? [entry.gender] : ['M', 'F']
    const made = {
      abilities,
      genders,
      baseExp: exp ?? 0,
      earlierStages: earlierStagesOf(source, entry),
      evolutions: context.evolutions.get(entry.id) ?? [],
      ...(hidden ? { hiddenAbility: hidden } : {}),
      ...(entry.maxHP ? { maxHp: entry.maxHP } : {}),
      // A form that learns as its species does says nothing of its own.
      ...(sameLearnset(learnset, context.speciesLearnset(form.of)) ? {} : { learnset }),
    }
    return { made, taught: apart.taught.filter((move) => !context.excludedMoves.has(move)) }
  }

  for (const form of sorted) {
    const entry = form.entry.species
    const base = common(entry, form.of, formSpriteFile(entry))
    switch (form.kind) {
      case 'looks':
        forms[entry.id] = { ...base, kind: 'looks', evolutions: context.evolutions.get(entry.id) ?? [] }
        break
      case 'fight': {
        const transform = form.transform && transformOf(form, entry, context.items)
        if (transform && transform.items.length === 0 && transform.move === undefined) problems.push(`No item of the game data or move brings the form ${entry.name}`)
        forms[entry.id] = { ...base, kind: 'fight', from: form.from, ...(form.alsoFrom ? { alsoFrom: form.alsoFrom } : {}), ...(transform ? { transform } : {}) }
        break
      }
      case 'gigantamax': {
        // The G-Max Move is said of the Pokémon it is of (Meowth's "G-Max Gold Rush").
        const move = toId(source.get(entry.changesFrom ?? entry.baseSpecies).canGigantamax ?? '')
        if (move === '') problems.push(`The engine names no G-Max Move for ${entry.name}`)
        else usedMoves.add(move)
        forms[entry.id] = { ...base, kind: 'gigantamax', from: form.from, move }
        break
      }
      default: {
        const { made, taught } = pokemon(form, names.rowOf(entry.id))
        if (form.kind === 'life') forms[entry.id] = { ...base, ...made, kind: 'life' }
        else if (form.kind === 'enemy') forms[entry.id] = { ...base, ...made, kind: 'enemy' }
        else if (form.kind === 'change') {
          const partners = rulings.partners?.[entry.id]?.partners
          for (const move of taught) usedMoves.add(move)
          forms[entry.id] = { ...base, ...made, kind: 'change', from: form.from, ...(partners ? { partners } : {}), taught, taughtBack: [] }
        } else if (form.kind === 'move') forms[entry.id] = { ...base, ...made, kind: 'move', from: form.from, move: toId(entry.requiredMove ?? '') }
        else {
          // Decision 394: the items that give a form are in the game data, "past" or not; a Z-Crystal gives nothing in Denborn.
          const items = [...(entry.requiredItems ?? []), ...(entry.requiredItem ? [entry.requiredItem] : [])].map((item) => toId(item)).filter((item, at, all) => all.indexOf(item) === at && context.items.has(item))
          if (items.length === 0) problems.push(`No item of the game data gives the form ${entry.name}`)
          forms[entry.id] = { ...base, ...made, kind: 'item', from: form.from, items }
        }
      }
    }
  }

  // Decision 427: the looks an item spent gives (Alcremie's Sweet on its cream).
  const looks = spentLooks(context, forms)
  problems.push(...looks.problems)
  Object.assign(forms, looks.forms)

  for (const [id, ruling] of Object.entries(rulings.partners ?? {})) {
    const form = forms[id]
    if (form?.kind !== 'change') problems.push(`The partners ruled for "${id}" (decision ${ruling.decision}) are of no form that can be changed`)
  }
  problems.push(...taughtByRuling(forms, rulings.formMoves ?? {}, (id) => context.fullLearnset(id), usedMoves))
  return { forms, problems, notes, usedMoves, usedAbilities }
}

/**
 * The moves a change teaches by the owner's ruling (decision 434), into the form ruled, or back to the Pokémon ruled from
 * each form changed from it. Checked both ways: a ruling names a form that can be changed or a Pokémon one is changed from,
 * each move is one the form taught can know, and none is one the engine already marks.
 */
export function taughtByRuling(
  forms: Record<string, FormData>,
  rulings: Readonly<Record<string, FormMovesRuling>>,
  fullLearnset: (id: string) => readonly Readonly<Record<string, readonly string[]>>[],
  usedMoves: Set<string>,
): string[] {
  const problems: string[] = []
  const changes = Object.values(forms).filter((form): form is ChangeFormData => form.kind === 'change')
  const knows = (id: string, move: string): boolean => fullLearnset(id).some((learnset) => move in learnset)
  for (const [id, ruling] of Object.entries(rulings)) {
    const into = forms[id]
    const backFrom = changes.filter((form) => form.from === id)
    if (into?.kind !== 'change' && backFrom.length === 0) {
      problems.push(`The moves ruled for "${id}" (decision ${ruling.decision}) are of no form that can be changed, nor of a Pokémon one goes back to`)
      continue
    }
    for (const move of ruling.moves) {
      if (!knows(id, move)) problems.push(`The move "${move}" ruled for "${id}" (decision ${ruling.decision}) is not one it can know`)
      usedMoves.add(move)
    }
    if (into?.kind === 'change') {
      const marked = ruling.moves.filter((move) => into.taught.includes(move))
      if (marked.length > 0) problems.push(`The moves ruled for "${id}" (decision ${ruling.decision}) need no ruling: the engine marks ${marked.join(', ')}`)
      forms[id] = { ...into, taught: [...into.taught, ...ruling.moves.filter((move) => !into.taught.includes(move))] }
    }
    for (const form of backFrom) forms[form.id] = { ...form, taughtBack: [...ruling.moves] }
  }
  return problems
}

/** A look's part and the item it is topped with, from PokéAPI's identifier (`alcremie-ruby-cream-love-sweet`), by the items it may be. */
export function lookAndItem(identifier: string, species: string, items: readonly string[]): { look: string; item: string } | undefined {
  if (!identifier.startsWith(`${species}-`)) return undefined
  const parts = identifier.slice(species.length + 1).split('-')
  for (let cut = 1; cut < parts.length; cut++) {
    const item = toId(parts.slice(cut).join('-'))
    if (items.includes(item)) return { look: parts.slice(0, cut).join('-'), item }
  }
  return undefined
}

/**
 * The looks of a species an evolution's item spent gives (decision 427), as
 * PokéAPI lists them: Alcremie's 63, each a cream topped by the Sweet spent.
 * PokéAPI's default is the species itself, and the engine's forms that only
 * look different are those topped by the first item; each other look is a form
 * of its own. Every evolution into the species is given which look each item
 * gives, by the look it evolves into.
 */
function spentLooks(context: FormContext, built: Readonly<Record<string, FormData>>): { forms: Record<string, FormData>; problems: string[] } {
  const forms: Record<string, FormData> = {}
  const problems: string[] = []
  for (const [speciesId, ruling] of Object.entries(context.rulings.spentLooks ?? {})) {
    const entry = context.source.get(speciesId)
    const evolutions = [...context.evolutions.values()].flat().filter((evolution) => evolution.to === speciesId)
    const items = [...new Set(evolutions.flatMap((evolution) => evolution.needs.flatMap((need) => (need.need === 'anyItem' ? need.items : []))))]
    if (items.length === 0) problems.push(`Decision ${ruling.decision} gives looks by the item spent, but no evolution into ${entry.name} spends one of several items`)
    /** The look by its part and item: the species itself, an engine's form of looks, or one made here. */
    const byLook = new Map<string, string | undefined>()
    const keyOf = (look: string, item: string): string => `${look} ${item}`
    // PokéAPI's default form of the species is the species itself.
    const ownRow = [...context.names.byIdentifier.values()].find((row) => row.isDefault && lookAndItem(row.identifier, speciesId, items) !== undefined)
    const own = ownRow ? lookAndItem(ownRow.identifier, speciesId, items) : undefined
    if (own) byLook.set(keyOf(own.look, own.item), undefined)
    else problems.push(`PokéAPI has no default look of ${entry.name} by the items its evolution spends`)
    for (const form of Object.values(built)) {
      if (form.kind !== 'looks' || form.of !== speciesId) continue
      const row = context.names.rowOf(form.id)
      const parsed = row ? lookAndItem(row.identifier, speciesId, items) : undefined
      if (parsed) byLook.set(keyOf(parsed.look, parsed.item), form.id)
      else problems.push(`The look ${form.name.en} of ${entry.name} names none of the items its evolution spends`)
    }
    for (const row of context.names.byIdentifier.values()) {
      const parsed = lookAndItem(row.identifier, speciesId, items)
      if (!parsed || byLook.has(keyOf(parsed.look, parsed.item))) continue
      const id = toId(row.identifier)
      const named = localizedNames(row, row.identifier)
      const spriteFile = lookSpriteFile(speciesId, parsed.look, parsed.item)
      const sprite = context.spriteSetOf(spriteFile)
      if (!sprite) problems.push(`No battle sprite pinned for the look ${named.name.en} (${spriteFile})`)
      // Its icon is its look's on the first item, where the sheet has one.
      const sameLook = [...byLook].find(([key]) => key.startsWith(`${parsed.look} `))?.[1]
      const iconCell = (sameLook === undefined ? undefined : context.iconCells[sameLook]) ?? entry.num
      forms[id] = { kind: 'looks', id, of: speciesId, num: entry.num, name: named.name, formName: named.formName, types: [...entry.types], baseStats: statsOf(entry), sprite, femaleSprite: false, spriteFile, iconCell, evolutions: [] }
      byLook.set(keyOf(parsed.look, parsed.item), id)
    }
    // The player picks the part too (decision 427: the cream): a source lacking the way into one of the engine's looks of
    // the species (Milcery into the Salted Cream, which the engine has as a look but not as an evolution) is given it, as
    // its way into the species' own look asks.
    for (const list of context.evolutions.values()) {
      const own = list.find((evolution) => evolution.to === speciesId && evolution.form === undefined)
      if (!own) continue
      for (const form of Object.values(built)) {
        if (form.kind !== 'looks' || form.of !== speciesId || list.some((evolution) => evolution.to === speciesId && evolution.form === form.id)) continue
        const added: Evolution = { to: speciesId, form: form.id, needs: own.needs }
        list.push(added)
        evolutions.push(added)
      }
    }
    // Each evolution into the species: the item spent picks the look of the part it evolves into.
    for (const evolution of evolutions) {
      const into = evolution.form === undefined ? own : (() => {
        const row = context.names.rowOf(evolution.form)
        return row ? lookAndItem(row.identifier, speciesId, items) : undefined
      })()
      if (!into) {
        problems.push(`An evolution into ${entry.name} goes to a look decision ${ruling.decision} cannot place`)
        continue
      }
      const given: Record<string, string> = {}
      for (const item of items) {
        const look = byLook.get(keyOf(into.look, item))
        if (look !== undefined) given[item] = look
        else if (!byLook.has(keyOf(into.look, item))) problems.push(`No look of ${entry.name} is ${into.look} with ${item}`)
      }
      evolution.looks = given
    }
  }
  return { forms, problems }
}
