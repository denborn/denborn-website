/**
 * The names of the forms, in English and French, from PokéAPI's tables
 * (`pokemon_forms`, `pokemon_form_names`). PokéAPI's identifier of a form is
 * most often the engine's id with hyphens (`vulpix-alola`, `vulpixalola`);
 * where it is not, data-sources/form-names.json says which it is, and each of
 * those is checked both ways: it must name a form PokéAPI has, and be needed.
 * Pure: the rows are handed in.
 */
import type { Row } from './pokeapi.ts'
import { type Localized, toId } from './texts.ts'

/** PokéAPI's form, as a form of the game data is told. */
export interface FormRow {
  /** PokéAPI's id of the form, and of the Pokémon it is (whose base EXP it has). */
  id: string
  pokemonId: string
  identifier: string
  /** Whether it is its Pokémon's default form (its species' own, for most). */
  isDefault: boolean
  /** What the Pokémon is called in this form, and the form's own name; either may be missing in a language. */
  name: Partial<Localized>
  formName: Partial<Localized>
}

export interface FormNames {
  /** PokéAPI's form for a form of the game data, by the engine's id. */
  rowOf(id: string): FormRow | undefined
  /** Every form PokéAPI has, by its identifier. */
  byIdentifier: ReadonlyMap<string, FormRow>
  problems(ids: ReadonlySet<string>): string[]
}

/** The forms PokéAPI has, with their names, and how a form of the game data finds its own. */
export function formNames(forms: readonly Row[], names: readonly Row[], languages: { en: string; fr: string }, exceptions: Readonly<Record<string, string>>): FormNames {
  const byId = new Map<string, FormRow>()
  for (const row of forms) {
    const id = row.id ?? ''
    byId.set(id, { id, pokemonId: row.pokemon_id ?? '', identifier: row.identifier ?? '', isDefault: row.is_default === '1', name: {}, formName: {} })
  }
  for (const row of names) {
    const form = byId.get(row.pokemon_form_id ?? '')
    const language = row.local_language_id === languages.en ? 'en' : row.local_language_id === languages.fr ? 'fr' : undefined
    if (!form || !language) continue
    if (row.pokemon_name) form.name[language] = row.pokemon_name
    if (row.form_name) form.formName[language] = row.form_name
  }
  const byIdentifier = new Map([...byId.values()].map((form) => [form.identifier, form]))
  const byKey = new Map([...byId.values()].map((form) => [toId(form.identifier), form]))
  return {
    byIdentifier,
    rowOf: (id) => {
      const exception = exceptions[id]
      return exception === undefined ? byKey.get(id) : byIdentifier.get(exception)
    },
    problems: (ids) =>
      Object.entries(exceptions).flatMap(([id, identifier]) => {
        if (!ids.has(id)) return [`data-sources/form-names.json names "${id}", which is no form of the game data`]
        if (!byIdentifier.has(identifier)) return [`data-sources/form-names.json gives "${identifier}" for ${id}, which PokéAPI does not have`]
        return byKey.has(id) ? [`data-sources/form-names.json is not needed for ${id}: PokéAPI's identifier says it`] : []
      }),
  }
}

/** A form's two names in both languages: what PokéAPI has, the other of the two where one is missing, English where French is. */
export function localizedNames(row: FormRow | undefined, english: string): { name: Localized; formName: Localized; missing: ('en' | 'fr')[] } {
  const pick = (first: Partial<Localized>, second: Partial<Localized>, language: 'en' | 'fr'): string | undefined => first[language] ?? second[language]
  const enName = pick(row?.name ?? {}, row?.formName ?? {}, 'en') ?? english
  const enForm = pick(row?.formName ?? {}, row?.name ?? {}, 'en') ?? english
  const frName = pick(row?.name ?? {}, row?.formName ?? {}, 'fr')
  const frForm = pick(row?.formName ?? {}, row?.name ?? {}, 'fr')
  const missing: ('en' | 'fr')[] = [...(row?.name.en ?? row?.formName.en ? [] : ['en' as const]), ...(frName === undefined ? ['fr' as const] : [])]
  return { name: { en: enName, fr: frName ?? enName }, formName: { en: enForm, fr: frForm ?? enForm }, missing }
}

/**
 * A form's own name tells it from its species' other forms, as a list of them shows it. Where PokéAPI gives two forms of one
 * species the same own name in a language (Paldean Tauros's three breeds, in French), each takes its whole name there.
 */
export function distinctFormNames<Form extends { id: string; of: string; name: Localized; formName: Localized }>(forms: readonly Form[]): { forms: Form[]; renamed: string[] } {
  const count = new Map<string, number>()
  const key = (form: Form, language: 'en' | 'fr'): string => `${form.of} ${language} ${form.formName[language]}`
  for (const form of forms) for (const language of ['en', 'fr'] as const) count.set(key(form, language), (count.get(key(form, language)) ?? 0) + 1)
  const renamed: string[] = []
  const named = forms.map((form) => {
    const shared = (['en', 'fr'] as const).filter((language) => (count.get(key(form, language)) ?? 0) > 1)
    if (shared.length === 0) return form
    renamed.push(`${form.id} (${shared.join(', ')})`)
    const formName = { ...form.formName }
    for (const language of shared) formName[language] = form.name[language]
    return { ...form, formName }
  })
  return { forms: named, renamed }
}
