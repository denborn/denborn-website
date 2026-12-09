/**
 * Counts which species unlock which class, by what opens each (decisions 636,
 * 641, 647, 650 and 652). It reads the real data pack, so run `pnpm data`
 * first:
 *
 *   node scripts/measure/class-unlocks.ts
 *
 * It is a measurement, not a test, and changes nothing: its numbers go to
 * DECISIONS.md and to the owner, who decides what opens a class. Run it again
 * whenever a list of `src/game-rules/class-lists.ts` changes. It counts the
 * species, whole learnset, not their forms.
 */
import { readFileSync } from 'node:fs'
import type { DataPack, SpeciesData } from '../../src/data/types.ts'
import { HEAL_OTHER_ABILITIES, HEAL_OTHER_MOVES, PRIORITY_ATTACKS, PUNCH_MOVES, REDIRECTING_ABILITIES, REDIRECTING_MOVES, SCREEN_MOVES } from '../../src/game-rules/class-lists.ts'

const pack = JSON.parse(readFileSync(new URL('../../src/data/generated/pack.json', import.meta.url), 'utf8')) as DataPack

/** The level a new campaign starts at: what a mark is worth to a character just made, with level-up moves only. */
const FIRST_LEVEL = 5

interface Marks {
  name: string
  moves: readonly string[]
  abilities: readonly string[]
}

const CLASSES: readonly Marks[] = [
  { name: 'Lifekeeper', moves: HEAL_OTHER_MOVES, abilities: HEAL_OTHER_ABILITIES },
  { name: 'Bastion', moves: REDIRECTING_MOVES, abilities: REDIRECTING_ABILITIES },
  { name: 'Warden', moves: SCREEN_MOVES, abilities: [] },
  { name: 'Striker', moves: PRIORITY_ATTACKS, abilities: [] },
  { name: 'Brawler', moves: PUNCH_MOVES, abilities: [] },
]

const species = Object.values(pack.species)

const learns = (one: SpeciesData, moves: readonly string[]): boolean => one.learnset.some((entry) => moves.includes(entry.move))
const learnsEarly = (one: SpeciesData, moves: readonly string[]): boolean => one.learnset.some((entry) => moves.includes(entry.move) && entry.level !== undefined && entry.level <= FIRST_LEVEL)
const has = (one: SpeciesData, abilities: readonly string[]): boolean => one.abilities.some((ability) => abilities.includes(ability))
const unlocks = (one: SpeciesData, marks: Marks): boolean => learns(one, marks.moves) || has(one, marks.abilities)

const missing = CLASSES.flatMap((marks) => [...marks.moves.filter((move) => !(move in pack.moves)), ...marks.abilities.filter((ability) => !(ability in pack.abilities))])
if (missing.length > 0) throw new Error(`Not in the data pack: ${missing.join(', ')}`)

console.log(`Data pack ${pack.version}: ${species.length} species, whole learnset.\n`)
console.log(`| Class | Species | By a move | By an Ability alone | A mark by level ${FIRST_LEVEL}, level-up moves, or the Ability |`)
console.log('|---|---|---|---|---|')
for (const marks of CLASSES) {
  const open = species.filter((one) => unlocks(one, marks))
  const byMove = open.filter((one) => learns(one, marks.moves))
  const early = open.filter((one) => learnsEarly(one, marks.moves) || has(one, marks.abilities))
  console.log(`| ${marks.name} | ${open.length} | ${byMove.length} | ${open.length - byMove.length} | ${early.length} |`)
}

console.log('\nOf the classes above, how many a species unlocks (Fighter and Arcanist are open to every species):\n')
const counts = new Map<number, string[]>()
for (const one of species) {
  const count = CLASSES.filter((marks) => unlocks(one, marks)).length
  counts.set(count, [...(counts.get(count) ?? []), one.id])
}
console.log('| Classes | Species |')
console.log('|---|---|')
for (const count of [...counts.keys()].sort((one, other) => one - other)) console.log(`| ${count} | ${counts.get(count)?.length ?? 0} |`)
console.log(`\nAll of them: ${(counts.get(CLASSES.length) ?? []).join(', ') || 'none'}.`)

console.log('\nEach mark alone:\n')
console.log('| Class | Mark | Species |')
console.log('|---|---|---|')
for (const marks of CLASSES) {
  for (const move of marks.moves) console.log(`| ${marks.name} | ${pack.moves[move]?.name.en ?? move} | ${species.filter((one) => learns(one, [move])).length} |`)
  for (const ability of marks.abilities) console.log(`| ${marks.name} | ${pack.abilities[ability]?.name.en ?? ability} (Ability) | ${species.filter((one) => has(one, [ability])).length} |`)
}
