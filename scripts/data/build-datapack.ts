/**
 * Builds the game data pack and writes it to src/data/generated/pack.json.
 *
 *   node scripts/data/build-datapack.ts            build; stop if anything is missing or if the pack is not the accepted one
 *   node scripts/data/build-datapack.ts --accept   build and record this pack as the accepted one
 *   node scripts/data/build-datapack.ts --report   also write data-sources/reports/data-pack.md for the owner
 *
 * The accepted pack's fingerprint is committed (data-sources/pack-fingerprint.json).
 * A build whose pack differs from it stops and lists what changed: a new
 * engine or PokéAPI version never rewrites the game data silently.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import type { Evolution, FormData } from '../../src/data/types.ts'
import { buildBattleText, ensureBattleText } from './lib/battle-text.ts'
import { buildDataPack } from './lib/build.ts'
import { type PinnedPoint, spritePointsOf } from './lib/sprite-points.ts'
import { crossCheck } from './lib/cross-check.ts'
import { type Fingerprint, SECTIONS, changes, fingerprintOf } from './lib/fingerprint.ts'
import { ROOT, readJson, stableJson, writeJson } from './lib/pinned.ts'

const FINGERPRINT = join(ROOT, 'data-sources/pack-fingerprint.json')
const OUT = join(ROOT, 'src/data/generated/pack.json')
/** The games' battle messages: beside the pack, not in it, so that a change of wording is not a change of game data. */
const BATTLE_TEXT = join(ROOT, 'src/data/generated/battle-text.json')
const REPORT = join(ROOT, 'data-sources/reports/data-pack.md')
/** Where each battle sprite is held (decisions 482, 487 and 495): beside the pack, not in it, so that a picture moved is not a change of game data. */
const SPRITE_POINTS = join(ROOT, 'src/data/generated/sprite-points.json')

const accept = process.argv.includes('--accept')
const report = process.argv.includes('--report')

const { pack, problems, notes, lock, formsOut } = await buildDataPack()
const heldItems = Object.values(pack.items)
  .filter((item) => item.holdable)
  .map((item) => item.id)
const { battleText, problems: textProblems } = await buildBattleText(await ensureBattleText(), heldItems, Object.keys(pack.abilities))
problems.push(...textProblems)
const spriteLock = await readJson<{ showdown: { files: Record<string, string> }; pack: { files: Record<string, string> } }>(join(ROOT, 'data-sources/sprites.lock.json'))
const pinnedPoints = await readJson<{ points: Record<string, PinnedPoint> }>(join(ROOT, 'data-sources/sprite-frames.json'))
const spritePoints = spritePointsOf({ ...spriteLock.showdown.files, ...spriteLock.pack.files }, pinnedPoints.points)
problems.push(...spritePoints.problems)
if (problems.length) {
  console.error(`The data pack cannot be built. ${problems.length} problem(s):`)
  for (const problem of problems) console.error(`  - ${problem}`)
  process.exit(1)
}

const fingerprint = fingerprintOf(pack)
const accepted = existsSync(FINGERPRINT) ? await readJson<Fingerprint>(FINGERPRINT) : null
const changed = accepted ? changes(accepted, fingerprint) : []
if (accept) {
  if (accepted && changed.length) {
    console.log(`Changes since the accepted pack (${accepted.version}):`)
    for (const line of changed) console.log(`  ${line}`)
  }
  await writeJson(FINGERPRINT, fingerprint)
} else if (!accepted || accepted.version !== pack.version) {
  console.error(
    accepted
      ? `The data pack (${pack.version}) is not the accepted one (${accepted.version}). ${changed.length} entr${changed.length === 1 ? 'y' : 'ies'} changed:`
      : 'No data pack has been accepted yet.',
  )
  for (const line of changed.slice(0, 200)) console.error(`  ${line}`)
  console.error('Review the changes, then run: pnpm data:accept')
  process.exit(1)
}

await mkdir(join(ROOT, 'src/data/generated'), { recursive: true })
await writeFile(OUT, stableJson(pack, 0))
await writeFile(BATTLE_TEXT, stableJson(battleText, 0))
await writeFile(SPRITE_POINTS, stableJson(spritePoints.points, 0))

const count = (section: (typeof SECTIONS)[number]) => Object.keys(pack[section]).length
console.log(
  `Data pack ${pack.version}: ${count('species')} species, ${count('moves')} moves, ${count('abilities')} Abilities, ${count('items')} items`,
)

if (report) {
  const differences = await crossCheck(pack, lock)
  const bag = Object.values(pack.items).filter((item) => item.bag)
  const speciesName = (id: string): string => pack.species[id]?.name.en ?? id
  /** The one gender a form is for, when the Pokémon that takes it may be of another: the game data says it by the form's own genders. */
  const onlyFor = (from: string, to: string): string | undefined => {
    const [gender, ...others] = pack.species[to]?.genders ?? []
    const locked = gender !== undefined && gender !== 'N' && others.length === 0 && (pack.species[from]?.genders ?? []).some((other) => other !== gender)
    return locked ? (gender === 'F' ? 'females only' : 'males only') : undefined
  }
  /** What a Pokémon becomes: a species, or a form of it (decision 389). */
  const intoName = (evolution: Evolution): string => (evolution.form === undefined ? speciesName(evolution.to) : (pack.forms[evolution.form]?.name.en ?? evolution.form))
  // Evolutions that ask for more than a level, or that the player picks among (decisions 392 and 426), as the general
  // rules and the owner's rulings make them (decisions 7, 379 to 382 and 424 to 430): of species, then of forms.
  const evolving = [
    ...Object.values(pack.species).map((species) => ({ id: species.id, num: species.num, name: species.name.en, evolutions: species.evolutions })),
    ...Object.values(pack.forms).flatMap((form) => (form.kind === 'fight' || form.kind === 'gender' || form.kind === 'gigantamax' ? [] : [{ id: form.of, num: form.num, name: form.name.en, evolutions: form.evolutions }])),
  ]
  const evolutions = evolving
    .sort((a, b) => a.num - b.num)
    .flatMap((from) => from.evolutions.map((evolution) => ({ from: from.name, to: intoName(evolution), needs: evolution.needs, only: onlyFor(from.id, evolution.to), picked: from.evolutions.filter((other) => other.to === evolution.to).length > 1 })))
    .filter((evolution) => evolution.only !== undefined || evolution.picked || evolution.needs.some((need) => need.need !== 'level'))
  const needWords = (need: (typeof evolutions)[number]['needs'][number]): string => {
    switch (need.need) {
      case 'level':
        return `level ${need.level}`
      case 'item':
        return `spends ${pack.items[need.item]?.name.en ?? need.item}`
      case 'move':
        return `knows ${pack.moves[need.move]?.name.en ?? need.move}`
      case 'stats':
        return `Attack ${need.attack} Defense`
      case 'teammate':
        return `beside ${speciesName(need.species)}`
      case 'moveType':
        return `knows a ${need.type} move`
      case 'teammateType':
        return `beside a ${need.type} Pokémon`
      case 'anyItem':
        return `spends one of ${need.items.map((item) => pack.items[item]?.name.en ?? item).join(', ')}`
      case 'money':
        return `spends ${need.amount} Pokédollars`
      case 'moveUses':
        return `used ${pack.moves[need.move]?.name.en ?? need.move} ${need.uses} times`
      case 'ability':
        return `${need.has ? 'with' : 'without'} ${pack.abilities[need.ability]?.name.en ?? need.ability}`
      case 'nature':
        return `a nature of ${need.natures.map((nature) => pack.natures[nature]?.name.en ?? nature).join(', ')}`
      case 'fightCrits':
        return `${need.crits} critical hits in one fight`
      case 'hpLost':
        return `${need.hp} HP lost`
      case 'recoilTaken':
        return `${need.hp} HP of recoil taken`
    }
  }
  const forms = Object.values(pack.forms).sort((a, b) => a.num - b.num || (a.id < b.id ? -1 : 1))
  const fightForms = forms.filter((form) => form.kind === 'fight')
  const femaleForms = forms.filter((form) => form.kind === 'gender')
  const gigantamaxForms = forms.filter((form) => form.kind === 'gigantamax')
  const keptForms = forms.filter((form) => form.kind !== 'fight' && form.kind !== 'gender' && form.kind !== 'gigantamax')
  const KIND_WORDS: Record<string, string> = { life: 'for life', looks: 'looks only', change: 'can be changed', item: 'an item gives it', move: 'a move gives it', enemy: 'enemies only' }
  const TRANSFORM_WORDS: Record<string, string> = { mega: 'Mega Evolution', primal: 'Primal Reversion', ultra: 'Ultra Burst' }
  /** How a form a fight brings is taken: by an Ability or a move of the fight, or by an item held or a move known (decisions 559 to 566). */
  const brought = (form: FormData): string =>
    form.kind === 'fight' && form.transform
      ? `${TRANSFORM_WORDS[form.transform.by] ?? form.transform.by}: ${[...form.transform.items.map((item) => pack.items[item]?.name.en ?? item), ...(form.transform.move ? [pack.moves[form.transform.move]?.name.en ?? form.transform.move] : [])].join(', ')}`
      : 'in the fight'
  /** What a form asks for, or who it fuses with. */
  const asked = (form: FormData): string =>
    form.kind === 'item' ? form.items.map((item) => pack.items[item]?.name.en ?? item).join(', ') : form.kind === 'move' ? (pack.moves[form.move]?.name.en ?? form.move) : form.kind === 'change' && form.partners ? `beside ${form.partners.map(speciesName).join(' or ')}` : ''
  const lines = [
    '# Data pack report',
    '',
    `Pack \`${pack.version}\`, from @pkmn/dex ${pack.sources.engine} and PokéAPI \`${pack.sources.pokeapi.slice(0, 7)}\`.`,
    'Generated by `pnpm data:report`. Nothing here is a ruling: it is what the sources say, for the owner to rule on.',
    '',
    `## Showdown and PokéAPI disagree (${differences.length})`,
    '',
    'The battle runs on Showdown\'s value.',
    '',
    ...(differences.length ? differences.map((line) => `- ${line}`) : ['None.']),
    '',
    `## What falls back (${notes.length})`,
    '',
    "Descriptions in English where PokéAPI has no French, and forms that show their species' icon where Showdown's sheet has none of their own.",
    '',
    ...(notes.length ? notes.map((line) => `- ${line}`) : ['None.']),
    '',
    `## Bag items (${bag.length})`,
    '',
    '| Item | Effect in Denborn |',
    '|---|---|',
    ...bag
      .sort((a, b) => (a.id < b.id ? -1 : 1))
      .map((item) => `| ${item.name.en} | \`${JSON.stringify(item.bag)}\` |`),
    '',
    `## Evolutions that ask for more than a level (${evolutions.length})`,
    '',
    '| From | Into | What it asks for |',
    '|---|---|---|',
    ...evolutions.map((evolution) => `| ${evolution.from} | ${evolution.to} | ${[...evolution.needs.map(needWords), ...(evolution.only ? [evolution.only] : [])].join(', ')} |`),
    '',
    `## Forms a Pokémon is, for life or changed into, or that an item or a move gives (${keptForms.length})`,
    '',
    'Sorted by what the engine says of each (decision 389). A sprite in `gen5` is a still picture (decision 421).',
    '',
    '| Form | Of | How | Asks | Types | Sprites | Icon |',
    '|---|---|---|---|---|---|---|',
    ...keptForms.map((form) => `| ${form.name.en} | ${speciesName(form.of)} | ${KIND_WORDS[form.kind] ?? form.kind} | ${asked(form)} | ${form.types.join(', ')} | \`${form.sprite}/${form.spriteFile}\` | ${form.iconCell === form.num ? "its species'" : String(form.iconCell)} |`),
    '',
    `## Forms left out (${formsOut.length})`,
    '',
    ...(formsOut.length ? ['| Form | Decision |', '|---|---|', ...formsOut.map((form) => `| \`${form.id}\` | ${form.decision} |`)] : ['None.']),
    '',
    `## Forms a fight brings (${fightForms.length})`,
    '',
    ...(fightForms.length ? ['| Form | Of | How | Types | Sprites |', '|---|---|---|---|---|', ...fightForms.map((form) => `| \`${form.id}\` | ${speciesName(form.of)} | ${brought(form)} | ${form.types.join(', ')} | \`${form.sprite}/${form.spriteFile}\` |`)] : ['None.']),
    '',
    `## Gigantamax forms, what a Dynamax shows with the G-Max Factor (${gigantamaxForms.length})`,
    '',
    ...(gigantamaxForms.length ? ['| Form | Of | G-Max Move | Sprites |', '|---|---|---|---|', ...gigantamaxForms.map((form) => `| \`${form.id}\` | ${speciesName(form.of)} | ${pack.moves[form.move]?.name.en ?? form.move} | \`${form.sprite}/${form.spriteFile}\` |`)] : ['None.']),
    '',
    `## Female forms, a female's by her gender (${femaleForms.length})`,
    '',
    ...(femaleForms.length ? ['| Form | Of | Types | Sprites |', '|---|---|---|---|', ...femaleForms.map((form) => `| \`${form.id}\` | ${speciesName(form.of)} | ${form.types.join(', ')} | \`${form.sprite}/${form.spriteFile}\`, the female picture |`)] : ['None.']),
    '',
  ]
  await mkdir(join(ROOT, 'data-sources/reports'), { recursive: true })
  await writeFile(REPORT, lines.join('\n'))
  console.log(`Report written: ${differences.length} disagreement(s), ${notes.length} note(s)`)
}
