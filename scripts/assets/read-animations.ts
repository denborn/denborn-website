/**
 * What the fan project's animation file holds (decision 438, the plan's
 * increment 2), written to data-sources/reports/animations-reading.md so that
 * the owner sees it before anything is built on it. It converts nothing and
 * runs nothing from the archive: the archive is checked by its SHA-256, the
 * one data file is taken out of it in memory and read as plain data.
 *
 *   node scripts/assets/read-animations.ts
 */
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { unzipSync } from 'fflate'
import { ROOT, readJson, sha256 } from '../data/lib/pinned.ts'
import { AnimationReadingError, type EssentialsAnimation, animationPlaces, essentialsAnimation, flashesInASecond, isLaterPart } from './lib/essentials-animations.ts'
import { FAN_ARCHIVE, fanArchiveBytes } from './lib/fan-project.ts'
import { type RubyValue, readMarshal, rubyText } from './lib/marshal.ts'

const REPORT = join(ROOT, 'data-sources/reports/animations-reading.md')
const PACK = join(ROOT, 'src/data/generated/pack.json')
/** Essentials plays 20 frames a second (its animation player, v21.1). */
const FPS = 20
/** WCAG 2.2's limit on flashes (2.3.1). */
const FLASHES_A_SECOND = 3
/** The animation fields Essentials v21.1 knows. */
const KNOWN_FIELDS = new Set(['@id', '@name', '@graphic', '@hue', '@position', '@array', '@timing', '@scope', '@speed'])
/** Prefixes the fan project and the projects it stands on give their own files. */
const PROJECT_PREFIXES = [/^PRSFX- /i, /^PRAS- /i, /^GEN8- /i, /^GEN9- /i, /^Gen 9 - /i, /^custom_/i]
/** RPG Maker XP's stock names: three digits, a word, two digits ("003-Attack01"). */
const XP_STOCK = /^\d{3}-[A-Za-z]+\d{2}$/
/** Names like RPG Maker VX Ace's and MV's stock: one of their words, capitalised, then a number ("Blow1", "Saint9"). No source listing them could be read on 2026-12-05. */
const VX_STOCK = /^(Absorb|Applause|Attack|Battle|Blow|Bow|Collapse|Damage|Darkness|Earth|Explosion|Fire|Flash|Heal|Ice|Light|Paralyze|Saint|Slash|Special|State|Sword|Thunder|Water|Wind)\d+$/

const lines: string[] = []
const say = (line = ''): void => {
  lines.push(line)
}

// --- The archive --------------------------------------------------------------

const bytes = await fanArchiveBytes()
const entries: { name: string; size: number }[] = []
const unzipped = unzipSync(bytes, {
  filter: (file) => {
    entries.push({ name: file.name, size: file.originalSize })
    return file.name === FAN_ARCHIVE.data
  },
})
const data = unzipped[FAN_ARCHIVE.data]
if (!data) throw new Error(`the archive has no ${FAN_ARCHIVE.data}`)

/** A folder's files by name without extension, lower case, as Essentials looks them up. */
function filesIn(folder: string): Map<string, { name: string; size: number }[]> {
  const files = new Map<string, { name: string; size: number }[]>()
  for (const entry of entries) {
    if (!entry.name.startsWith(folder) || entry.name.endsWith('/')) continue
    const name = entry.name.slice(folder.length)
    const stem = name.replace(/\.[^.]+$/, '').toLowerCase()
    files.set(stem, [...(files.get(stem) ?? []), { name, size: entry.size }])
  }
  return files
}
const sheets = filesIn(FAN_ARCHIVE.sheets)
const sounds = filesIn(FAN_ARCHIVE.sounds)
const mib = (size: number): string => `${(size / 1_048_576).toFixed(1)} MiB`
const sum = (files: Iterable<{ size: number }[]>): number => [...files].reduce((total, group) => total + group.reduce((all, file) => all + file.size, 0), 0)

say('# The fan project\'s animations, as read')
say()
say('Written by scripts/assets/read-animations.ts on the archive of the "Gen 9 Move Animation Project" (decision 438). Nothing is converted here and nothing of the archive is run: it is checked by its SHA-256, its data file is read as plain data (scripts/assets/lib/marshal.ts) and turned into animations by what Essentials v21.1 says each field means (scripts/assets/lib/essentials-animations.ts), which stops on anything it does not know.')
say()
say(`- Archive: \`${FAN_ARCHIVE.path.slice(ROOT.length)}\`, ${bytes.length.toLocaleString('en')} bytes, SHA-256 \`${sha256(bytes)}\` (the one measured on 2026-12-04).`)
say(`- Data file: \`${FAN_ARCHIVE.data}\`, ${data.length.toLocaleString('en')} bytes.`)
say(`- Sheets (\`${FAN_ARCHIVE.sheets}\`): ${[...sheets.values()].flat().length} files, ${mib(sum(sheets.values()))}.`)
say(`- Sounds (\`${FAN_ARCHIVE.sounds}\`): ${[...sounds.values()].flat().length} files, ${mib(sum(sounds.values()))}; ${[...sounds.values()].filter((group) => group.length > 1).length} names have more than one file (another extension).`)
say()

// --- The file, as Ruby objects -----------------------------------------------

const tree = readMarshal(data)
const places = animationPlaces(tree)

/** How each field of the animations is filled, and the names of a few animations for each value of a field this reader does not know. */
const census = new Map<string, number>()
const unknown = new Map<string, Map<string, string[]>>()
const valueText = (value: RubyValue): string =>
  value === null ? 'nil' : typeof value !== 'object' ? String(value) : value.kind === 'string' ? JSON.stringify(rubyText(value)) : value.kind
for (const place of places) {
  if (place === null || typeof place !== 'object' || place.kind !== 'array') continue
  const name = place.ivars?.get('@name')
  const label = name !== undefined && name !== null && typeof name === 'object' && name.kind === 'string' ? rubyText(name) : '?'
  for (const [field, value] of place.ivars ?? []) {
    census.set(field, (census.get(field) ?? 0) + 1)
    if (KNOWN_FIELDS.has(field)) continue
    const byValue = unknown.get(field) ?? new Map<string, string[]>()
    const text = valueText(value)
    byValue.set(text, [...(byValue.get(text) ?? []), label])
    unknown.set(field, byValue)
  }
}
say('## The file')
say()
say(`Ruby's Marshal 4.8. One \`PBAnimations\` holding ${places.length} places in its \`@array\`, ${places.filter((place) => place === null).length} of them empty.`)
say()
say('| Field of an animation | Animations that have it | Known to Essentials v21.1 |')
say('|---|---|---|')
for (const [field, count] of [...census].sort()) say(`| \`${field}\` | ${count} | ${KNOWN_FIELDS.has(field) ? 'yes' : '**no**'} |`)
say()
for (const [field, byValue] of unknown) {
  say(`**\`${field}\`**, not in Essentials v21.1's \`PBAnimation\`:`)
  for (const [value, names] of byValue) say(`- ${value}: ${names.length} animations, for instance ${names.slice(0, 6).map((name) => `\`${name}\``).join(', ')}`)
  say()
}

// --- The strict reading -------------------------------------------------------

/** Each place read on its own, strictly, then reading past the fields not known yet; what stops either is listed. */
const stops: string[] = []
const pastFields: string[] = []
/** The names of the animations the reading stops on. */
const stopped: string[] = []
const all: EssentialsAnimation[] = []
places.forEach((place, index) => {
  if (place === null) return
  try {
    all.push(essentialsAnimation(place, index))
    return
  } catch (error) {
    if (!(error instanceof AnimationReadingError)) throw error
    stopped.push(/"([^"]*)"/.exec(error.message)?.[1] ?? '')
    if (!/a field @\w+ this reader does not know/.test(error.message)) {
      stops.push(error.message)
      return
    }
  }
  try {
    all.push(essentialsAnimation(place, index, new Set(unknown.keys())))
    pastFields.push(String(index))
  } catch (error) {
    if (!(error instanceof AnimationReadingError)) throw error
    stops.push(error.message)
  }
})
const stop = pastFields.length > 0 || stops.length > 0
say('## The reading')
say()
if (!stop) say('The reading went through: every field and value is one Essentials v21.1 knows.')
else {
  say(`**The reading stops** on ${pastFields.length + stops.length} of ${places.filter((place) => place !== null).length} animations. Until each stop is understood, nothing is converted.`)
  say()
  if (pastFields.length > 0) say(`- ${pastFields.length} stop only on ${[...unknown.keys()].map((field) => `\`${field}\``).join(' or ')}; below they are read past those fields, for this report only.`)
  for (const reason of stops) say(`- ${reason}; left out below.`)
}
say()

// --- Against the game's moves --------------------------------------------------

const pack = await readJson<{ moves: Record<string, unknown> }>(PACK).catch(() => {
  throw new Error(`${PACK} is missing: run pnpm data first`)
})
const moves = Object.keys(pack.moves).map((id) => id.toUpperCase())
const firstOf = new Map<string, EssentialsAnimation>()
for (const animation of all) if (!firstOf.has(animation.name)) firstOf.set(animation.name, animation)
const animated = moves.filter((move) => firstOf.has(`Move:${move}`))
const stoppedMoves = stopped.filter((name) => moves.includes(name.replace(/^(Opp)?Move:/, '')))
if (stopped.length > 0) {
  say(`Of the ${stopped.length} animations the reading stops on, ${stoppedMoves.length === 0 ? 'none is' : `${stoppedMoves.length} are`} a move of the game${stoppedMoves.length > 0 ? `: ${stoppedMoves.join(', ')}` : ' (they are Z-Moves)'}.`)
  say()
}
const lacking = moves.filter((move) => !firstOf.has(`Move:${move}`))
const prefixOf = (name: string): string => /^(Move|OppMove|Common):/.exec(name)?.[1] ?? 'other'
const byPrefix = new Map<string, number>()
for (const animation of all) byPrefix.set(prefixOf(animation.name), (byPrefix.get(prefixOf(animation.name)) ?? 0) + 1)
say('## Against the game\'s moves')
say()
say(`${all.length} animations: ${[...byPrefix].map(([prefix, count]) => `${count} \`${prefix}\``).join(', ')}. Of the game's ${moves.length} moves, ${animated.length} have a \`Move:\` animation and ${moves.filter((move) => firstOf.has(`OppMove:${move}`)).length} also an \`OppMove:\` one. Lacking: ${lacking.join(', ') || 'none'}.`)
say()
const byName = new Map<string, EssentialsAnimation[]>()
for (const animation of all) byName.set(animation.name, [...(byName.get(animation.name) ?? []), animation])
const repeated = [...byName].filter(([, group]) => group.length > 1)
say(`Names given to more than one place (Essentials plays a later part as the place after the first, whatever its name): ${repeated.length}.`)
say()
if (repeated.length > 0) {
  say('| Name | Places |')
  say('|---|---|')
  for (const [name, group] of repeated) say(`| \`${name}\` | ${group.map((animation) => animation.index).join(', ')} |`)
  say()
}

// --- What the animations do ------------------------------------------------------

/**
 * The animations a fight may play: every move's and its foe's version, each with its later parts (the places right
 * after it whose names have no prefix, as "Barrage hit 2" or "Fly charging": Essentials plays a later part as the
 * first's place plus a number), and every shared one. A place named as a section ("~ Gen 1 Moves ~"), left
 * unnamed, or named a placeholder is no part.
 */
const used = new Set<EssentialsAnimation>()
const byIndex = new Map(all.map((animation) => [animation.index, animation]))
const isPart = (animation: EssentialsAnimation | undefined): animation is EssentialsAnimation => animation !== undefined && isLaterPart(animation.name)
const partsOf = new Map<string, EssentialsAnimation[]>()
for (const move of moves) {
  for (const name of [`Move:${move}`, `OppMove:${move}`]) {
    const first = firstOf.get(name)
    if (!first) continue
    used.add(first)
    const parts: EssentialsAnimation[] = []
    for (let next = byIndex.get(first.index + 1); isPart(next); next = byIndex.get(next.index + 1)) parts.push(next)
    for (const part of parts) used.add(part)
    if (parts.length > 0) partsOf.set(name, parts)
  }
}
for (const animation of all) if (prefixOf(animation.name) === 'Common') used.add(animation)
const sections = all.filter((animation) => animation.name.trim() === '' || /^~.*~$/.test(animation.name.trim()))
const loose = all.filter((animation) => prefixOf(animation.name) === 'other' && !used.has(animation) && !sections.includes(animation) && !/placeholder/i.test(animation.name))
say(`Places with no prefix: ${all.filter((animation) => prefixOf(animation.name) === 'other').length}: later parts of moves (below), ${sections.length} section titles or empty places, placeholders (below), and ${loose.length} others, parts of moves the game does not have: ${loose.map((animation) => `\`${animation.name}\``).join(', ') || 'none'}.`)
say()
const partKind = (part: EssentialsAnimation): string => (/hit \d+$/i.test(part.name) ? 'a later hit' : /charging/i.test(part.name) ? 'a charging turn' : 'another')
say(`Later parts of the game's moves: ${[...partsOf.values()].flat().length}, in ${partsOf.size} animations: ${['a later hit', 'a charging turn', 'another'].map((kind) => `${[...partsOf.values()].flat().filter((part) => partKind(part) === kind).length} ${kind}`).join(', ')}. Which part Essentials plays when is in its move scripts, to be read there. The others:`)
say()
for (const [name, parts] of partsOf) {
  const others = parts.filter((part) => partKind(part) === 'another')
  if (others.length > 0) say(`- \`${name}\`: ${others.map((part) => `\`${part.name}\``).join(', ')}`)
}
say()
const placeholders = all.filter((animation) => /placeholder/i.test(animation.name))
say(`Places named as placeholders: ${placeholders.length}.`)
say()
say('| Place | Name | After | Frames | Sheet | Sounds |')
say('|---|---|---|---|---|---|')
for (const animation of placeholders) {
  const before = byIndex.get(animation.index - 1)
  const soundNames = animation.timings.filter((timing) => timing.type === 0).map((timing) => timing.name || '(cry)')
  say(`| ${animation.index} | \`${animation.name}\` | \`${before?.name ?? ''}\` | ${animation.frames.length} | \`${animation.graphic}\` | ${[...new Set(soundNames)].map((name) => `\`${name}\``).join(', ') || 'none'} |`)
}
say()
const counted = [...used]
const quantile = (values: number[], q: number): number => values.sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(q * values.length))] ?? 0
const lengths = counted.map((animation) => animation.frames.length / FPS)
say('## What the animations a fight may play do')
say()
say(`${counted.length} animations: every move's and its foe's version with their later parts, and the ${byPrefix.get('Common') ?? 0} shared ones.`)
say()
say(`- Length at ${FPS} frames a second: shortest ${quantile(lengths, 0).toFixed(2)} s, middle ${quantile(lengths, 0.5).toFixed(2)} s, nine in ten under ${quantile(lengths, 0.9).toFixed(2)} s, longest ${quantile(lengths, 1).toFixed(2)} s.`)
const cells = counted.flatMap((animation) => animation.frames.flatMap((frame) => frame.map((cell, place) => ({ cell, battler: place < 2 }))))
const drawn = cells.filter((entry) => entry.cell !== null && entry.cell.visible)
const tally = (pick: (entry: (typeof drawn)[number]) => string | undefined): string => {
  const counts = new Map<string, number>()
  for (const entry of drawn) {
    const key = pick(entry)
    if (key !== undefined) counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return [...counts].sort().map(([key, count]) => `${key} ${count.toLocaleString('en')}`).join(', ')
}
say(`- Cells drawn (frame by frame): ${drawn.length.toLocaleString('en')}, ${drawn.filter((entry) => entry.battler).length.toLocaleString('en')} of them the two Pokémon's own sprites.`)
say(`- Blending: ${tally((entry) => `${entry.battler ? 'sprite' : 'picture'} ${['normal', 'added', 'taken away'][entry.cell?.blend ?? 0]}`)}.`)
say(`- Focus: ${tally((entry) => (entry.battler ? undefined : ['', 'target', 'user', 'user and target', 'screen'][entry.cell?.focus ?? 0]))}.`)
say(`- Priority of pictures: ${tally((entry) => (entry.battler ? undefined : ['behind everything', 'in front of everything', 'behind its focus', 'in front of its focus'][entry.cell?.priority ?? 0]))}.`)
say(`- Drawn towards a colour: ${tally((entry) => ((entry.cell?.color[3] ?? 0) > 0 ? (entry.battler ? 'sprite' : 'picture') : undefined)) || 'none'}; toned: ${tally((entry) => (entry.cell?.tone.some((value) => value !== 0) ? (entry.battler ? 'sprite' : 'picture') : undefined)) || 'none'}; turned: ${tally((entry) => (entry.cell?.angle ? (entry.battler ? 'sprite' : 'picture') : undefined)) || 'none'}; mirrored: ${tally((entry) => (entry.cell?.mirror ? (entry.battler ? 'sprite' : 'picture') : undefined)) || 'none'}.`)
say(`- Pictures that copy a Pokémon's sprite (pattern −1 or −2 in a cell after the first two): ${drawn.filter((entry) => !entry.battler && (entry.cell?.pattern ?? 0) < 0).length.toLocaleString('en')}.`)
say(`- Most cells in one frame: ${Math.max(0, ...counted.flatMap((animation) => animation.frames.map((frame) => frame.filter((cell) => cell !== null).length)))}.`)
const hued = counted.filter((animation) => animation.hue !== 0)
say(`- Sheets shifted in hue: ${hued.length === 0 ? 'none' : hued.map((animation) => `\`${animation.name}\` (${animation.hue})`).join(', ')}.`)
const timings = counted.flatMap((animation) => animation.timings)
const kinds = ['a sound', 'a background set', 'a background changed', 'a foreground set', 'a foreground changed']
say(`- Timings: ${kinds.map((kind, type) => `${kind} ${timings.filter((timing) => timing.type === type).length.toLocaleString('en')}`).join(', ')}; sounds with no name (the user's cry): ${timings.filter((timing) => timing.type === 0 && timing.name === '').length}.`)
say(`- Volumes from ${Math.min(...timings.filter((t) => t.type === 0).map((t) => t.volume))} to ${Math.max(...timings.filter((t) => t.type === 0).map((t) => t.volume))}; pitches from ${Math.min(...timings.filter((t) => t.type === 0).map((t) => t.pitch))} to ${Math.max(...timings.filter((t) => t.type === 0).map((t) => t.pitch))}.`)
const flashing = counted.filter((animation) => flashesInASecond(animation) > FLASHES_A_SECOND)
say(`- More than ${FLASHES_A_SECOND} flashes within a second, counted as WCAG 2.3.1 counts them (decision 479): ${flashing.length === 0 ? 'none' : flashing.map((animation) => `\`${animation.name}\``).join(', ')}. The most in any animation: ${Math.max(0, ...counted.map(flashesInASecond))}.`)
say()
for (const animation of flashing) {
  say(`  \`${animation.name}\`, ${animation.frames.length} frames: ${animation.timings
    .filter((timing) => timing.type > 0)
    .sort((a, b) => a.frame - b.frame)
    .map((timing) => `frame ${timing.frame} ${kinds[timing.type] ?? ''}${timing.name ? ` "${timing.name}"` : ''} (opacity ${timing.opacity ?? '–'}, colour ${timing.color.map((value) => value ?? '–').join('/')}, over ${timing.duration})`)
    .join('; ')}`)
}
say()

// --- Files ---------------------------------------------------------------------

/** Every file the animations a fight may play name, with the animations naming it. */
const named = { sheets: new Map<string, Set<string>>(), sounds: new Map<string, Set<string>>() }
const note = (into: Map<string, Set<string>>, file: string, animation: string): void => {
  into.set(file, (into.get(file) ?? new Set()).add(animation))
}
for (const animation of counted) {
  if (animation.graphic !== '') note(named.sheets, animation.graphic, animation.name)
  for (const timing of animation.timings) {
    if (timing.type === 0 && timing.name !== '') note(named.sounds, timing.name, animation.name)
    if ((timing.type === 1 || timing.type === 3) && timing.name !== '') note(named.sheets, timing.name, animation.name)
  }
}
const found = (folder: Map<string, { name: string; size: number }[]>, file: string) => folder.get(file.replace(/\.[^.]+$/, '').toLowerCase())
const missing = (folder: Map<string, { name: string; size: number }[]>, files: Map<string, Set<string>>): string[] => [...files.keys()].filter((file) => !found(folder, file))
const weight = (folder: Map<string, { name: string; size: number }[]>, files: Map<string, Set<string>>): number =>
  [...files.keys()].reduce((total, file) => total + Math.min(...(found(folder, file) ?? [{ size: 0 }]).map((entry) => entry.size)), 0)
say('## Files')
say()
say(`- Sheets named: ${named.sheets.size} (${mib(weight(sheets, named.sheets))}); missing from the archive: ${missing(sheets, named.sheets).map((file) => `\`${file}\``).join(', ') || 'none'}.`)
say(`- Sounds named: ${named.sounds.size} (${mib(weight(sounds, named.sounds))}, the smallest file of each name); missing from the archive: ${missing(sounds, named.sounds).map((file) => `\`${file}\``).join(', ') || 'none'}.`)
const twice = [...named.sounds.keys()].filter((file) => (found(sounds, file)?.length ?? 0) > 1)
say(`- Sounds named that have more than one file (another extension; which one Essentials plays is to be read in its engine): ${twice.length}.`)
say()

/** Whose a file looks to be, by its name alone. */
function evidence(file: string): 'project' | 'xp' | 'vx' | 'other' {
  if (PROJECT_PREFIXES.some((prefix) => prefix.test(file))) return 'project'
  if (XP_STOCK.test(file)) return 'xp'
  if (VX_STOCK.test(file)) return 'vx'
  return 'other'
}
const LABELS = { xp: "RPG Maker XP's stock naming", vx: "named like RPG Maker VX Ace's or MV's stock", other: 'another name: to check' } as const
for (const [kind, files] of [['Sheets', named.sheets], ['Sounds', named.sounds]] as const) {
  const outside = [...files].filter(([file]) => evidence(file) !== 'project')
  say(`### ${kind} not named as the projects' own (${outside.length} of ${files.size})`)
  say()
  say('Named by Pokémon Reborn (`PRSFX-`, `PRAS-`), the Gen 8 and Gen 9 projects (`GEN8-`, `GEN9-`, `Gen 9 -`, `custom_`) is counted as the projects\' own. Decision 466 leaves out what is named as RPG Maker\'s stock: the list below is for the owner to confirm, no source listing RPG Maker\'s files having been found.')
  say()
  say('| File | By its name | Animations naming it |')
  say('|---|---|---|')
  for (const [file, animations] of outside.sort(([a], [b]) => a.localeCompare(b))) {
    const kindOf = evidence(file)
    if (kindOf === 'project') continue
    say(`| \`${file}\` | ${LABELS[kindOf]} | ${animations.size}: ${[...animations].slice(0, 4).map((name) => `\`${name}\``).join(', ')}${animations.size > 4 ? ', …' : ''} |`)
  }
  say()
}

await writeFile(REPORT, `${lines.join('\n')}\n`)
console.log(`Written: ${REPORT.slice(ROOT.length)}${stop ? `\nThe reading stops on ${pastFields.length + stops.length} animations: see the report.` : ''}`)
