/**
 * The report on where a Pokémon stands, how large it is drawn and where a
 * move's animation lands (decision 482, `tasks/SPRITE_PLACEMENT_PLAN.md`).
 * It changes nothing in the app: it reads the sprites and their sources, and
 * measures the board's pages.
 *
 *   node scripts/measure/sprite-placement.ts census    every sprite file: its size, the games' origin in it, the pack's frame and numbers
 *   node scripts/measure/sprite-placement.ts page      the board's places measured at three screens (`--build` builds the board again first; `--only fight` one place; `--check` holds the places that must not move to the baseline)
 *   node scripts/measure/sprite-placement.ts report    the report, from the two: data-sources/reports/sprite-placement.md
 *
 * What it writes goes to `tmp/sprite-placement/`, which is never committed: its pictures show the artwork.
 */
import { type CensusEntry, ownSection, runCensus } from './sprite-census.ts'
import { readFile } from 'node:fs/promises'
import { BASELINE_PATH, type SpriteMeasure, movedSince, runPage } from './sprite-page.ts'
import { writeReport } from './sprite-report.ts'

const command = process.argv[2]

/** How many entries pass a test, out of how many. */
const count = (entries: readonly CensusEntry[], test: (entry: CensusEntry) => boolean): string => `${entries.filter(test).length} of ${entries.length}`

if (command === 'census') {
  const census = await runCensus()
  const { entries } = census
  const animated = entries.filter((entry) => entry.set === 'gen5ani')
  const showdown = animated.filter((entry) => entry.source === 'showdown')
  const pack = animated.filter((entry) => entry.source === 'pack')
  const games = showdown.filter((entry) => entry.num <= 649)
  const fitted = (entry: CensusEntry): number => (entry.games && 'share' in entry.games ? entry.games.share : -1)
  console.log(`Sprite files pinned: ${entries.length} (${showdown.length} Showdown animated, ${pack.length} pack, ${entries.length - animated.length} stills); not pinned in the folders: ${census.unpinned.join(', ') || 'none'}`)
  console.log(`Games' origin, Generations 1 to 5 (Showdown's animated): exact ${count(games, (entry) => fitted(entry) === 1)}, at least 0.99 ${count(games, (entry) => fitted(entry) >= 0.99)}, at least 0.9 ${count(games, (entry) => fitted(entry) >= 0.9)}; not found ${count(games, (entry) => fitted(entry) < 0)}`)
  console.log(`Pack's own files: hold proven ${count(pack, (entry) => entry.pack?.hold !== undefined)}; square as large as the longer side ${count(pack, (entry) => entry.pack?.lead?.longerSide === true)}; box in the middle across ${count(pack, (entry) => entry.pack?.lead?.centredAcross === true)}, down ${count(pack, (entry) => entry.pack?.lead?.centredDown === true)}`)
  const twins = showdown.filter((entry) => entry.pack?.twin)
  console.log(`Showdown's with a pack twin: ${count(showdown, (entry) => entry.pack?.twin !== undefined)}; same box ${count(twins, (entry) => entry.pack?.twin?.sameSize === true)}, within a pixel ${count(twins, (entry) => entry.pack?.twin?.withinOne === true)}; first frames the same ${count(twins, (entry) => entry.pack?.twin?.firstShare === 1)}; hold borrowed ${count(twins, (entry) => entry.pack?.hold !== undefined)}`)
  console.log(`Pack's numbers: own section ${count(animated, (entry) => entry.pack?.from !== undefined && entry.pack.from === ownSection(entry))}, a species' instead ${count(animated, (entry) => entry.pack?.from !== undefined && entry.pack.from !== ownSection(entry))}, none ${count(animated, (entry) => entry.pack?.from === undefined)}; a scale of their own ${animated.filter((entry) => entry.pack?.metrics && (entry.side === 'front' ? entry.pack.metrics.front.scale : entry.pack.metrics.back.scale) !== undefined).map((entry) => entry.file).join(', ') || 'none'}`)
  console.log(`Metrics sections in two files: ${census.metricsTwice.length}; problems: ${census.metricsProblems.length}`)
  console.log('Written: tmp/sprite-placement/census.json')
} else if (command === 'page') {
  const at = process.argv.indexOf('--only')
  const only = at > 0 ? process.argv[at + 1] : undefined
  const measures = await runPage({ build: process.argv.includes('--build'), only })
  // The places that must not move, held to the measures taken before any change (`tmp/sprite-placement/baseline.json`).
  if (process.argv.includes('--check')) {
    const baseline = (JSON.parse(await readFile(BASELINE_PATH, 'utf8')) as { measures: SpriteMeasure[] }).measures
    const moved = movedSince(baseline, measures)
    console.log(moved.length === 0 ? 'Nothing that must not move has moved.' : `Moved, and must not have:\n  ${moved.join('\n  ')}`)
    if (moved.length > 0) process.exitCode = 1
  }
  const wrong = measures.filter((one) => !one.expected)
  console.log(`Measured ${measures.length} sprites; drawn with another picture than their own: ${wrong.length ? wrong.map((one) => `${one.member} in ${one.place} (${one.url})`).join(', ') : 'none'}`)
  console.log(`Written: tmp/sprite-placement/page${only ? `-${only}` : ''}.json, pictures in tmp/sprite-placement/pictures/`)
} else if (command === 'report') {
  console.log(`Written: ${await writeReport()}`)
} else {
  console.error('Usage: node scripts/measure/sprite-placement.ts census | page [--build] [--only <place>] [--check] | report')
  process.exitCode = 1
}
