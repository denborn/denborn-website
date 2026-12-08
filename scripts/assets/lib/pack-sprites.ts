/**
 * The battle sprites of Generations 6 to 9 the fan pack gives (decision 388):
 * which of its pictures each is, checked against Pokémon Essentials' pinned
 * data, read from the pack's pinned archives and converted. The archives were
 * downloaded by hand from the pack's page (MediaFire's links expire) into
 * `.cache/sprite-packs/`; each is checked by its SHA-256 before anything is
 * read from it, and nothing in them is run.
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { unzipSync } from 'fflate'
import { CACHE, ensureFile, sha256 } from '../../data/lib/pinned.ts'
import { animationSpeeds, essentialsFormName, roundedAlpha, sameForm, speedsOf, stripGif } from './pack.ts'
import { pngPicture } from './png.ts'

/** What `pack-forms.json` holds: the pinned Essentials data, and the pictures whose form is not form 0. */
export interface PackForms {
  essentials: {
    repository: string
    tags: Record<string, { commit: string; files: Record<string, string> }>
  }
  /**
   * A row with `gmax` is a Gigantamax picture (decision 559), which Essentials does not name: the plugin's own
   * `PBS/pokemon_metrics_gmax.txt` does, by its section "[NAME,form]"; its `formName` is empty.
   */
  files: Record<string, { essentials: string; name: string; form: number; formName: string; picture: string; sweet?: string; gmax?: true }>
}

/** The plugin's file that names every Gigantamax picture of the pack by its section, "[MEOWTH,3]". */
export const GMAX_METRICS = 'PBS/pokemon_metrics_gmax.txt'

/** The sections of a metrics file, "MEOWTH,3". */
export const sectionsOf = (text: string): Set<string> => new Set([...text.matchAll(/^\[([^\]]+)\]/gm)].map((match) => match[1] ?? ''))

/** What a tag of Essentials says of the forms: its two PBS files, and its form script where it is pinned. */
export interface EssentialsData {
  pokemon: string
  forms: string
  formHandlers?: string
}

const FORM_HANDLERS = 'Data/Scripts/014_Pokemon/001_Pokemon-related/001_FormHandlers.rb'

/**
 * The Sweets of Alcremie's looks in the order Essentials numbers them (decision 427): its form is a Sweet's place
 * plus seven times its cream's, as Essentials' own script for Milcery says.
 */
export function sweetsOf(formHandlers: string): string[] {
  const block = /MultipleForms\.register\(:MILCERY,[\s\S]*?sweets\s*=\s*\[([^\]]+)\]/.exec(formHandlers)?.[1]
  return block === undefined ? [] : block.split(',').map((sweet) => sweet.trim().replace(/^:/, ''))
}

/** The pack's two archives as downloaded, with their SHA-256, where they are kept. */
export interface PackArchives {
  folder: string
  sprites: { file: string; sha256: string }
  plugin: { file: string; sha256: string }
}

/** One sprite the pack is to give: its file's name as Showdown would name it, and what the engine plays it as. */
export interface PackNeed {
  file: string
  /** The Pokémon's National Pokédex number and its id, which the pack writes in capitals. */
  num: number
  species: string
  /** Showdown's name of the form the engine plays ("Active", "M"; empty for a Pokémon of one form). */
  forme: string
  /** A female picture of its Pokémon, or its female form. */
  female: boolean
  /** A female picture most Pokémon do not have: none in the pack is no problem. */
  optional?: boolean
}

/** A picture of the pack: its file, the Essentials id and form its speed is read by. */
interface Picture {
  picture: string
  name: string
  form: number
  female: boolean
}

/** Essentials 21.1, which the pack follows, stops at Calyrex (898): the Pokémon after it are read in tag v22. */
const LAST_IN_21 = 898
const tagOf = (num: number): string => (num > LAST_IN_21 ? 'v22' : 'v21.1')

/** Which picture of the pack each sprite is, checked against Essentials' own names of the forms. */
export function picturesFor(
  needs: readonly PackNeed[],
  table: PackForms['files'],
  essentials: Readonly<Record<string, EssentialsData>>,
  gmaxSections: ReadonlySet<string> = new Set(),
): { pictures: Map<string, Picture>; problems: string[] } {
  const pictures = new Map<string, Picture>()
  const problems: string[] = []
  for (const need of needs) {
    const row = table[need.file]
    if (row?.gmax) {
      if (!gmaxSections.has(`${row.name},${row.form}`)) problems.push(`${need.file}: the plugin's ${GMAX_METRICS} has no section [${row.name},${row.form}]`)
      if (row.picture !== `${row.name}_${row.form}`) problems.push(`${need.file}: its picture ${row.picture} is not the pack's name for [${row.name},${row.form}]`)
      pictures.set(need.file, { picture: row.picture, name: row.name, form: row.form, female: false })
      continue
    }
    if (row) {
      const data = essentials[row.essentials]
      // A look by a Sweet: its cream is the form Essentials names, its Sweet's place is the script's.
      const place = row.sweet === undefined ? 0 : sweetsOf(data?.formHandlers ?? '').indexOf(row.sweet)
      if (place < 0) problems.push(`${need.file}: Essentials ${row.essentials}'s form script has no Sweet ${row.sweet ?? ''}`)
      const named = data && essentialsFormName(data.pokemon, data.forms, row.name, row.form - Math.max(place, 0))
      // A row may name the species' own picture (decision 498): its form 0, which Essentials often leaves unnamed ("").
      if ((named ?? '') !== row.formName) problems.push(`${need.file}: Essentials ${row.essentials} names form ${row.form - Math.max(place, 0)} of ${row.name} "${named ?? 'nothing'}", not "${row.formName}"`)
      pictures.set(need.file, { picture: row.picture, name: row.name, form: row.form, female: false })
      continue
    }
    const name = need.species.toUpperCase()
    if (need.female) {
      pictures.set(need.file, { picture: `${name}_female`, name, form: 0, female: true })
      continue
    }
    if (need.file !== need.species) {
      problems.push(`${need.file}: no row of data-sources/pack-forms.json says which picture of the pack it is`)
      continue
    }
    const data = essentials[tagOf(need.num)]
    const named = data && essentialsFormName(data.pokemon, data.forms, name, 0)
    if (!sameForm(need.forme, named)) problems.push(`${need.file}: the engine plays its "${need.forme}" form, Essentials' form 0 is "${named ?? 'nothing'}", and no row of data-sources/pack-forms.json says which picture it is`)
    pictures.set(need.file, { picture: name, name, form: 0, female: false })
  }
  return { pictures, problems }
}

/** Reads one of the pack's archives, after checking it is the one pinned. */
async function archive(archives: PackArchives, which: 'sprites' | 'plugin', wanted: (name: string) => boolean): Promise<Record<string, Uint8Array>> {
  const { file, sha256: expected } = archives[which]
  const bytes = await readFile(join(archives.folder, file))
  const actual = sha256(bytes)
  if (actual !== expected) throw new Error(`${file} has SHA-256 ${actual}, not the ${expected} pinned: download the pack's ${file} again from its page`)
  return unzipSync(bytes, { filter: (entry) => wanted(entry.name) })
}

/** Essentials' data for each tag the pack's forms are read in, fetched from its repository at the pinned commit and checked. */
async function essentialsData(forms: PackForms): Promise<Record<string, EssentialsData>> {
  const data: Record<string, EssentialsData> = {}
  for (const [tag, { commit, files }] of Object.entries(forms.essentials.tags)) {
    const text = async (file: string): Promise<string> => {
      const path = join(CACHE, 'essentials', commit, file)
      await ensureFile({ url: `https://raw.githubusercontent.com/${forms.essentials.repository}/${commit}/${file}`, path, sha256: files[file] })
      return readFile(path, 'utf8')
    }
    data[tag] = { pokemon: await text('PBS/pokemon.txt'), forms: await text('PBS/pokemon_forms.txt'), ...(FORM_HANDLERS in files ? { formHandlers: await text(FORM_HANDLERS) } : {}) }
  }
  return data
}

const SPRITES_FOLDER = 'Animated Pokemon Sprites/Graphics/Pokemon'

/**
 * The GIFs of the sprites needed, by their path under the sprites' folder (`gen5ani/kingambit.gif`), and what stopped
 * any. `unconvertible` names the sprites whose picture is no GIF to make (more colours than a GIF holds, a strip that is
 * no row of square frames), each with why; they are among the problems too.
 */
export async function convertPack(
  needs: readonly PackNeed[],
  forms: PackForms,
  archives: PackArchives,
): Promise<{ files: Map<string, Uint8Array>; problems: string[]; notes: string[]; unconvertible: Map<string, string> }> {
  const notes: string[] = []
  const metrics = await archive(archives, 'plugin', (name) => /^PBS\/pokemon_metrics.*\.txt$/.test(name))
  const gmax = metrics[GMAX_METRICS]
  const { pictures, problems } = picturesFor(needs, forms.files, await essentialsData(forms), gmax ? sectionsOf(new TextDecoder().decode(gmax)) : new Set())
  const strips = new Set([...pictures.values()].flatMap(({ picture }) => [`${SPRITES_FOLDER}/Front/${picture}.png`, `${SPRITES_FOLDER}/Back/${picture}.png`]))
  const images = await archive(archives, 'sprites', (name) => strips.has(name))
  const { speeds, problems: speedProblems } = animationSpeeds(Object.entries(metrics).map(([name, bytes]) => ({ name, text: new TextDecoder().decode(bytes) })))
  problems.push(...speedProblems)
  const optionalFiles = new Set(needs.filter((need) => need.optional).map((need) => need.file))
  const files = new Map<string, Uint8Array>()
  const unconvertible = new Map<string, string>()
  for (const [file, picture] of pictures) {
    // A female picture is had from both sides, or not at all.
    const sides = [`${SPRITES_FOLDER}/Front/${picture.picture}.png`, `${SPRITES_FOLDER}/Back/${picture.picture}.png`]
    if (optionalFiles.has(file) && !sides.every((side) => side in images)) continue
    const speed = speedsOf(speeds, picture.name, picture.form, picture.female)
    for (const [side, folder, set] of [['Front', 'gen5ani', speed.front], ['Back', 'gen5ani-back', speed.back]] as const) {
      const path = `${SPRITES_FOLDER}/${side}/${picture.picture}.png`
      const bytes = images[path]
      if (!bytes) {
        if (!optionalFiles.has(file)) problems.push(`${file}: the pack has no ${side.toLowerCase()} picture ${picture.picture}`)
        continue
      }
      try {
        const { picture: shown, rounded } = roundedAlpha(pngPicture(bytes, path))
        if (rounded > 0) notes.push(`${path}: ${rounded} half transparent pixels made clear or solid`)
        files.set(`${folder}/${file}.gif`, stripGif(shown, set, path))
      } catch (error) {
        const why = `${path}: ${error instanceof Error ? error.message : String(error)}`
        problems.push(why)
        unconvertible.set(file, why)
      }
    }
  }
  return { files, problems, notes, unconvertible }
}
