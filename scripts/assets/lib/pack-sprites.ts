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
import { animationSpeeds, essentialsFormName, sameForm, speedsOf, stripGif } from './pack.ts'
import { pngPicture } from './png.ts'

/** What `pack-forms.json` holds: the pinned Essentials data, and the pictures whose form is not form 0. */
export interface PackForms {
  essentials: {
    repository: string
    tags: Record<string, { commit: string; files: Record<string, string> }>
  }
  files: Record<string, { essentials: string; name: string; form: number; formName: string; picture: string }>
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
export function picturesFor(needs: readonly PackNeed[], table: PackForms['files'], essentials: Readonly<Record<string, { pokemon: string; forms: string }>>): { pictures: Map<string, Picture>; problems: string[] } {
  const pictures = new Map<string, Picture>()
  const problems: string[] = []
  for (const need of needs) {
    const row = table[need.file]
    if (row) {
      const data = essentials[row.essentials]
      const named = data && essentialsFormName(data.pokemon, data.forms, row.name, row.form)
      if (named !== row.formName) problems.push(`${need.file}: Essentials ${row.essentials} names form ${row.form} of ${row.name} "${named ?? 'nothing'}", not "${row.formName}"`)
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
async function essentialsData(forms: PackForms): Promise<Record<string, { pokemon: string; forms: string }>> {
  const data: Record<string, { pokemon: string; forms: string }> = {}
  for (const [tag, { commit, files }] of Object.entries(forms.essentials.tags)) {
    const text = async (file: string): Promise<string> => {
      const path = join(CACHE, 'essentials', commit, file)
      await ensureFile({ url: `https://raw.githubusercontent.com/${forms.essentials.repository}/${commit}/${file}`, path, sha256: files[file] })
      return readFile(path, 'utf8')
    }
    data[tag] = { pokemon: await text('PBS/pokemon.txt'), forms: await text('PBS/pokemon_forms.txt') }
  }
  return data
}

const SPRITES_FOLDER = 'Animated Pokemon Sprites/Graphics/Pokemon'

/** The GIFs of the sprites needed, by their path under the sprites' folder (`gen5ani/kingambit.gif`), and what stopped any. */
export async function convertPack(needs: readonly PackNeed[], forms: PackForms, archives: PackArchives): Promise<{ files: Map<string, Uint8Array>; problems: string[] }> {
  const { pictures, problems } = picturesFor(needs, forms.files, await essentialsData(forms))
  const strips = new Set([...pictures.values()].flatMap(({ picture }) => [`${SPRITES_FOLDER}/Front/${picture}.png`, `${SPRITES_FOLDER}/Back/${picture}.png`]))
  const images = await archive(archives, 'sprites', (name) => strips.has(name))
  const metrics = await archive(archives, 'plugin', (name) => /^PBS\/pokemon_metrics.*\.txt$/.test(name))
  const { speeds, problems: speedProblems } = animationSpeeds(Object.entries(metrics).map(([name, bytes]) => ({ name, text: new TextDecoder().decode(bytes) })))
  problems.push(...speedProblems)
  const optionalFiles = new Set(needs.filter((need) => need.optional).map((need) => need.file))
  const files = new Map<string, Uint8Array>()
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
        files.set(`${folder}/${file}.gif`, stripGif(pngPicture(bytes, path), set, path))
      } catch (error) {
        problems.push(error instanceof Error ? error.message : String(error))
      }
    }
  }
  return { files, problems }
}
