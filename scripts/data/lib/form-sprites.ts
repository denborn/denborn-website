/**
 * The battle sprites of the forms (decisions 389 and 421), by the names of
 * their files as Showdown names its own: the sprite sync pins them, the build
 * of the game data reads them. A female form is drawn with its species' female
 * pictures and has none of its own (decision 409).
 */
import { Dex, type Species } from '@pkmn/dex'
import { type FormRulings, lookAndItem, sortedForms } from './form-build.ts'
import { formNames } from './form-names.ts'
import { formSpriteFile, lookSpriteFile } from './forms.ts'
import { ROOT, readJson } from './pinned.ts'
import { ensurePokeapi, readTable } from './pokeapi.ts'

/** One form's sprite: its file's name, and what the pack's pictures are found by. */
export interface FormSprite {
  file: string
  num: number
  species: string
  /** The engine's name of the form ("Galar", "Ruby-Cream"), or a look's own (decision 427). */
  forme: string
}

/** The female form of a species the engine splits by gender: a form of its own named "F" (decision 409). */
export const femaleFormOf = (entry: Species): Species | undefined =>
  entry.gender === 'M' ? (entry.otherFormes ?? []).map((name) => Dex.species.get(name)).find((form) => form.forme === 'F' && form.gender === 'F') : undefined

/** Every form's sprite of the playable species, as the game data will have them. */
export async function formSprites(playable: readonly Species[]): Promise<FormSprite[]> {
  const rulings = await readJson<FormRulings & { evolutions?: Record<string, { needs: { need: string; items?: string[] }[] }> }>(`${ROOT}data-sources/rulings.json`)
  const ids = new Set(playable.map((entry) => entry.id))
  const female = new Set(playable.flatMap((entry) => femaleFormOf(entry)?.id ?? []))
  const sorted = sortedForms({ all: Dex.species.all(), get: (name) => Dex.species.get(name) }, ids, female, rulings)
  const sprites: FormSprite[] = sorted.forms.map(({ entry, of }) => ({ file: formSpriteFile(entry.species), num: entry.species.num, species: of, forme: entry.forme }))

  // The looks an item spent gives (decision 427): PokéAPI's forms of the species, but those the engine has.
  const lock = await ensurePokeapi()
  const exceptions = (await readJson<{ pokeapi: Record<string, string> }>(`${ROOT}data-sources/form-names.json`)).pokeapi
  const names = formNames(await readTable(lock, 'pokemon_forms'), [], { en: '', fr: '' }, exceptions)
  for (const species of Object.keys(rulings.spentLooks ?? {})) {
    // The items the evolutions into it spend, one of several: the rulings on them are named after its looks.
    const into = Object.entries(rulings.evolutions ?? {}).filter(([target]) => target.startsWith(species))
    const items = [...new Set(into.flatMap(([, ruling]) => ruling.needs.flatMap((need) => need.items ?? [])))]
    const engine = new Set(sorted.forms.filter((form) => form.of === species).flatMap(({ entry }) => names.rowOf(entry.id)?.identifier ?? []))
    for (const row of names.byIdentifier.values()) {
      const parsed = lookAndItem(row.identifier, species, items)
      if (!parsed || row.isDefault || engine.has(row.identifier)) continue
      const entry = Dex.species.get(species)
      sprites.push({ file: lookSpriteFile(species, parsed.look, parsed.item), num: entry.num, species, forme: `${parsed.look} ${parsed.item}` })
    }
  }
  return sprites
}
