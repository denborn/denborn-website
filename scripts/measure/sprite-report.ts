/**
 * The report of decision 482, written from the census and the board's
 * measures (`tmp/sprite-placement/census.json` and `page.json`) into
 * `data-sources/reports/sprite-placement.md`. Numbers only: its pictures stay
 * in `tmp/sprite-placement/pictures/`, never committed, as they show the
 * artwork.
 */
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ROOT } from '../data/lib/pinned.ts'
import { CENSUS_PATH, type Census, type CensusEntry, ESSENTIALS_HOLD_BELOW_BASE, ownSection } from './sprite-census.ts'
import { BASELINE_PATH, PAGE_PATH, SCREENS, type SpriteMeasure } from './sprite-page.ts'

export const REPORT_PATH = join(ROOT, 'data-sources/reports/sprite-placement.md')

const round = (value: number, places = 2): string => (Number.isFinite(value) ? String(Math.round(value * 10 ** places) / 10 ** places) : '—')
const share = (part: number, whole: number): string => `${part} of ${whole}`

/** Quantiles of some numbers: least, median, most. */
function spread(values: readonly number[]): string {
  if (values.length === 0) return '—'
  const sorted = [...values].sort((a, b) => a - b)
  const at = (q: number): number => sorted[Math.floor(q * (sorted.length - 1))] ?? Number.NaN
  return `${round(at(0), 1)} to ${round(at(1), 1)} (median ${round(at(0.5), 1)})`
}

/** What each kind of DS screen is, in the places measured. */
const SCREEN_KINDS: Record<string, string> = { scene: 'a scene', den: 'the den’s inside: the list’s showcase', dex: 'a Pokédex screen', menu: 'a menu screen', touch: 'the touch screen', blank: 'a blank screen' }

const table = (head: readonly string[], rows: readonly (readonly string[])[]): string[] => [`| ${head.join(' | ')} |`, `|${head.map(() => ' --- ').join('|')}|`, ...rows.map((row) => `| ${row.join(' | ')} |`)]

export async function writeReport(): Promise<string> {
  const census = JSON.parse(await readFile(CENSUS_PATH, 'utf8')) as Census
  const page = JSON.parse(await readFile(PAGE_PATH, 'utf8')) as { taken: string; on: { commit: string; changed: string[] }; measures: SpriteMeasure[] }
  const { entries } = census
  const measures = page.measures.filter((one) => one.expected)
  // The measures taken before any change, when kept: what each place was.
  const baseline = existsSync(BASELINE_PATH) ? (JSON.parse(await readFile(BASELINE_PATH, 'utf8')) as { measures: SpriteMeasure[] }).measures.filter((one) => one.expected) : undefined
  const byFile = new Map<string, CensusEntry>(entries.map((entry) => [`/sprites/${entry.file}`, entry]))
  const lines: string[] = []
  const say = (...text: string[]): void => {
    lines.push(...text)
  }

  say(
    '# Where a Pokémon stands, how large it is drawn, where a move lands — the report',
    '',
    'Decision 482, increment 1 of the plan (`tasks/SPRITE_PLACEMENT_PLAN.md`). Measured, not changed: nothing in the app was changed to take these numbers.',
    'Written by `node scripts/measure/sprite-placement.ts report` from the census (`census`) and the board’s measures (`page`, board page Screens/Sprite placement).',
    `The pictures named below are in \`tmp/sprite-placement/pictures/\` (never committed: they show the artwork).`,
    '',
    `- Census taken ${census.generated}; sources: ${Object.entries(census.sources)
      .map(([name, value]) => `${name} ${value}`)
      .join('; ')}.`,
    `- Board measured ${page.taken} on commit \`${page.on.commit.slice(0, 8)}\` with ${page.on.changed.length} files changed in the tree (another session’s fight animations among them), from a static build of the board, with reduced motion so that nothing moves while measured.`,
    `- Screens: ${SCREENS.map((screen) => screen.name).join('; ')}.`,
    '',
  )

  // 1. Mewtwo and Bulbasaur.
  say('## 1. Mewtwo smaller than Bulbasaur', '')
  const showcaseOf = (from: readonly SpriteMeasure[] | undefined, screen: string, member: string): SpriteMeasure | undefined =>
    from?.find((one) => one.place === 'list' && one.screen === screen && one.member === member && one.screenKind === 'den')
  const drawn = (one: SpriteMeasure | undefined): string => (one?.box ? `${round(one.box.width, 1)} × ${round(one.box.height, 1)} (×${round(one.scale)})` : '—')
  const shorter = (mewtwo: SpriteMeasure | undefined, bulbasaur: SpriteMeasure | undefined): string => (mewtwo?.box && bulbasaur?.box && mewtwo.box.height < bulbasaur.box.height ? ' **Mewtwo shorter**' : '')
  const mewtwoRows = SCREENS.map((screen) => {
    const before = [showcaseOf(baseline, screen.name, 'mewtwo'), showcaseOf(baseline, screen.name, 'bulbasaur')] as const
    const now = [showcaseOf(measures, screen.name, 'mewtwo'), showcaseOf(measures, screen.name, 'bulbasaur')] as const
    return [screen.name, `${drawn(before[0])} against ${drawn(before[1])}${shorter(...before)}`, `${drawn(now[0])} against ${drawn(now[1])}${shorter(...now)}`]
  })
  say(
    'Reproduced in the **list of characters** (its showcase; the session’s room and the import screen draw the same one), not in creation’s own frame, where Mewtwo was drawn larger. The cause: the showcase’s room is about 82 DS pixels wide and Mewtwo’s picture 90, so `showcasePixel` (`src/ui/showcase.ts`) took whole device pixels off each pixel of Mewtwo until it fitted, and none off Bulbasaur’s; on a screen of one device pixel a pixel, Mewtwo’s pixels dropped to half. Mewtwo (picture 90 × 69) against Bulbasaur (37 × 38), drawn, in DS pixels:',
    '',
    ...table(['Screen', 'Before (baseline)', 'Now (decision 490: one size, nothing fitted)'], mewtwoRows),
    '',
    'Pictures: `list-480x1.png`, `list-480x2.png`, `list-412x2.625.png`.',
    '',
  )

  // 2. One scale a place.
  say('## 2. The scale each Pokémon of the panel is drawn at, place by place', '')
  say(
    'DS pixels a pixel of its picture takes (the paper sheet, outside the DS, in CSS pixels). One place should have one scale; where the panel’s spread is wider than rounding to device pixels makes it, the place fits each picture to its room on its own.',
    '',
  )
  const placesOrder = ['fight', 'creation', 'recap', 'list', 'portrait', 'paper', 'plain', 'encounter-scene', 'encounter-hub', 'encounter-enemy']
  /** Each place's scales on a screen, grouped as the place shows them: a fight's two sides, a place's kinds of screen. */
  const grouped = (from: readonly SpriteMeasure[], place: string, screen: string): Map<string, SpriteMeasure[]> => {
    const groups = new Map<string, SpriteMeasure[]>()
    for (const one of from.filter((measure) => measure.place === place && measure.screen === screen && (place !== 'fight' || measure.backdrop === 'meadow'))) {
      const key = place === 'fight' ? `${place} (${one.side ?? ''})` : `${place}${one.screenKind ? ` (${SCREEN_KINDS[one.screenKind] ?? one.screenKind})` : ''}`
      groups.set(key, [...(groups.get(key) ?? []), one])
    }
    return groups
  }
  const range = (group: readonly SpriteMeasure[] | undefined): string => (group?.length ? `${round(Math.min(...group.map((one) => one.scale)))} to ${round(Math.max(...group.map((one) => one.scale)))}` : '—')
  const rows: string[][] = []
  for (const place of placesOrder) {
    for (const screen of SCREENS) {
      const before = baseline && grouped(baseline, place, screen.name)
      for (const [key, group] of grouped(measures, place, screen.name)) {
        const scales = group.map((one) => one.scale)
        const least = Math.min(...scales)
        const most = Math.max(...scales)
        const smallest = group.filter((one) => one.scale === least).map((one) => one.member)
        rows.push([key, screen.name, String(group.length), range(before?.get(key)), range(group), most - least > 0.15 ? `**differ** (smallest: ${smallest.slice(0, 4).join(', ')})` : 'one scale'])
      }
    }
  }
  say(...table(['Place', 'Screen', 'Pokémon', 'Before (baseline)', 'Now', ''], rows), '')

  // 3. The fight.
  say('## 3. A fight, on the fifteen backdrops', '')
  const fights = measures.filter((one) => one.place === 'fight' && one.box && one.marks?.base && one.screen === SCREENS[0].name)
  const backdrops = [...new Set(fights.map((one) => one.backdrop ?? ''))]
  say(
    `Measured on ${backdrops.length} backdrops, both sides, the camera at rest, at ${SCREENS[0].name}. Fourteen of them are one drawing of the ground; the beach has its own bases, a little further right on the screen. Today a Pokémon stands by the middle of its feet, read off its picture (cyan cross on the board); the base’s middle is magenta. In DS pixels, across then down; a positive number is to the right of or under the base’s middle.`,
    '',
    'The rules drawn over each picture (`fight-<side>-<backdrop>-480x1.png`): **cyan** today’s box; **magenta** the games’ rule (the games’ origin of the picture, found in Black 2 and White 2’s own sprite, on the base’s middle); **yellow** Essentials’ rule with the pack’s numbers (the middle of the bottom of the pack’s square frame, on Essentials’ point for the side, ' +
      `${ESSENTIALS_HOLD_BELOW_BASE.far} DS pixel under the far base’s middle and ${ESSENTIALS_HOLD_BELOW_BASE.near} under the near one’s, as on its own bases, then moved by the pack’s offsets).`,
    '',
  )
  for (const side of ['far', 'near'] as const) {
    const meadow = fights.filter((one) => one.side === side && one.backdrop === 'meadow')
    const sideRows = meadow.map((one) => {
      const entry = byFile.get(one.url)
      const box = one.box ?? { x: 0, y: 0, width: 0, height: 0 }
      const base = one.marks?.base ?? { x: 0, y: 0 }
      const stands = one.marks?.stands ?? { x: 0, y: 0 }
      const scale = box.width / one.natural.width
      const games = entry?.games && 'origin' in entry.games ? { x: base.x - entry.games.origin.x * scale, y: base.y - entry.games.origin.y * scale } : undefined
      const metrics = entry?.pack?.metrics
      const hold = entry?.pack?.hold
      const offset = metrics && (side === 'near' ? metrics.back : metrics.front)
      const essentials = offset && hold ? { x: base.x + offset.x - hold.x * scale, y: base.y + ESSENTIALS_HOLD_BELOW_BASE[side] + offset.y - hold.y * scale } : undefined
      const from = (to: { x: number; y: number } | undefined): string => (to ? `${round(box.x - to.x, 1)}, ${round(box.y - to.y, 1)}` : '—')
      return [one.member, `${one.natural.width} × ${one.natural.height}`, `×${round(scale)}`, `${round(stands.x - base.x, 1)}, ${round(stands.y - base.y, 1)}`, `${round(box.x + box.width / 2 - base.x, 1)}, ${round(box.y + box.height - base.y, 1)}`, from(games), from(essentials)]
    })
    say(
      `### The ${side} side, on the meadow`,
      '',
      ...table(['Pokémon', 'Picture', 'Scale', 'Stands today, from the base’s middle', 'Box’s bottom middle, from the base’s middle', 'Today’s box from the games’ rule', 'Today’s box from Essentials’ rule'], sideRows),
      '',
    )
  }
  /** How far today's box is from where a rule puts it, in DS pixels, straight. */
  const gap = (one: SpriteMeasure, rule: 'games' | 'essentials'): number | undefined => {
    const entry = byFile.get(one.url)
    const box = one.box
    const base = one.marks?.base
    if (!entry || !box || !base) return undefined
    const scale = box.width / one.natural.width
    const side = one.side === 'near' ? 'near' : 'far'
    let at: { x: number; y: number } | undefined
    if (rule === 'games' && entry.games && 'origin' in entry.games) at = { x: base.x - entry.games.origin.x * scale, y: base.y - entry.games.origin.y * scale }
    const offset = side === 'near' ? entry.pack?.metrics?.back : entry.pack?.metrics?.front
    const hold = entry.pack?.hold
    if (rule === 'essentials' && offset && hold) at = { x: base.x + offset.x - hold.x * scale, y: base.y + ESSENTIALS_HOLD_BELOW_BASE[side] + offset.y - hold.y * scale }
    return at && Math.hypot(box.x - at.x, box.y - at.y)
  }
  const acrossBackdrops = backdrops.map((backdrop) => {
    const here = fights.filter((one) => one.backdrop === backdrop)
    const gaps = (side: string, rule: 'games' | 'essentials'): string => spread(here.filter((one) => one.side === side).flatMap((one) => gap(one, rule) ?? []))
    return [backdrop, gaps('far', 'games'), gaps('near', 'games'), gaps('far', 'essentials'), gaps('near', 'essentials')]
  })
  say(
    '### Every backdrop: how far today’s box is from each rule’s, in DS pixels',
    '',
    'For each Pokémon of the panel that the rule has numbers for. Every backdrop measured on screen; all fifteen give the same numbers, as today’s way and both rules all stand a Pokémon from its base’s middle, which the beach only moves.',
    '',
    ...table(['Backdrop', 'Games’ rule, far', 'Games’ rule, near', 'Essentials’ rule, far', 'Essentials’ rule, near'], acrossBackdrops),
    '',
  )

  // 4. The census.
  const animated = entries.filter((entry) => entry.set === 'gen5ani')
  const showdown = animated.filter((entry) => entry.source === 'showdown')
  const packFiles = animated.filter((entry) => entry.source === 'pack')
  const gamesHave = showdown.filter((entry) => entry.games && 'origin' in entry.games)
  const exact = gamesHave.filter((entry) => entry.games && 'share' in entry.games && entry.games.share === 1)
  const notInGames = showdown.filter((entry) => entry.num <= 649 && entry.games && 'problem' in entry.games)
  const twins = showdown.filter((entry) => entry.pack?.twin)
  say(
    '## 4. Every sprite: what the games and the fan games say of it',
    '',
    `${entries.length} files pinned (${showdown.length} Showdown animated, ${packFiles.length} converted from the fan pack, ${entries.length - animated.length} stills). In the folders but not pinned: ${census.unpinned.join(', ') || 'none'}.`,
    '',
    '### The games’ own origin',
    '',
    `Black 2 and White 2 draw each sprite as a puppet of parts around one point, its origin, which the battle puts where the Pokémon stands (\`MultiCellSprite\`, \`src/pml/pml_multi_cell_sprite.c\` of the decompilation). The puppet’s first frame, rendered from the decompilation’s own files, was laid on the first frame of Showdown’s GIF of the same Pokémon: it lies exactly on it for ${share(exact.length, gamesHave.length)} sides; the others, with the share of their drawn pixels that lie on each other: ${gamesHave
      .filter((entry) => entry.games && 'share' in entry.games && entry.games.share < 1)
      .map((entry) => `${entry.file} ${round(entry.games && 'share' in entry.games ? entry.games.share : 0, 3)}`)
      .join(', ')}. So where the games hold every one of these pictures is known, to the pixel. ${notInGames.length} sides of Generations 1 to 5 are forms the games do not have (Alolan, Galarian, Hisuian forms, Pikachu’s caps, Arceus-Fairy…): Showdown’s pictures of them have no origin of the games’. Arceus’s types are one puppet in other colours, as in the games.`,
    '',
    `The origin is about the bottom of the picture, never its middle across: ${['mewtwo', 'charizard', 'bulbasaur', 'onix', 'lugia']
      .map((name) => {
        const entry = gamesHave.find((one) => one.file === `gen5ani/${name}.gif`)
        return entry?.games && 'origin' in entry.games ? `${name} ${entry.games.origin.x} of ${entry.size.width} across, ${entry.games.origin.y} of ${entry.size.height} down` : name
      })
      .join('; ')}.`,
    '',
    '### The fan pack’s frame',
    '',
    `The pack draws each Pokémon from a square frame held by the middle of its bottom edge. The conversion cuts it to the box its drawing moves in (\`cropped\`, \`scripts/assets/lib/pack.ts\`) and keeps nothing of where that box was; the census reads it back from the pack’s pictures: the hold point is known for ${share(packFiles.filter((entry) => entry.pack?.hold).length, packFiles.length)} of the pack’s files.`,
    `The lead “the box in the middle of a square as large as its longer side” (plan, section 2) **does not hold**: the square is as large as the box’s longer side for ${share(packFiles.filter((entry) => entry.pack?.lead?.longerSide).length, packFiles.length)}, the box is in its middle across for ${packFiles.filter((entry) => entry.pack?.lead?.centredAcross).length} and down for ${packFiles.filter((entry) => entry.pack?.lead?.centredDown).length}. Kingambit’s front is 60 × 96 at (31, 9) of a square of 120. No arithmetic can stand in for the frame: it is read from the pack’s pictures.`,
    '',
    `Showdown’s pictures against the pack’s of the same Pokémon (${twins.length}): the same box ${share(twins.filter((entry) => entry.pack?.twin?.sameSize).length, twins.length)}, within a pixel ${twins.filter((entry) => entry.pack?.twin?.withinOne).length}; the same first frame ${twins.filter((entry) => entry.pack?.twin?.firstShare === 1).length}. The pack’s pictures of Generations 1 to 5 are Black and White’s, often started on another frame or cut a pixel otherwise: its numbers can be brought over only where the box is the same.`,
    '',
    '### The fan pack’s numbers',
    '',
    `Every picture has offsets in the pack’s metrics (\`PBS/pokemon_metrics*.txt\` of its plugin), its own section or, as the plugin falls back, its species’ (${animated.filter((entry) => entry.pack?.from !== undefined && entry.pack.from !== ownSection(entry)).length} of ${animated.length} by the species’). A scale of their own, which the plugin uses instead of every front sprite’s 2 and back sprite’s 3: ${animated
      .filter((entry) => entry.pack?.metrics && (entry.side === 'front' ? entry.pack.metrics.front.scale : entry.pack.metrics.back.scale) !== undefined)
      .map((entry) => `${entry.file} (${entry.side === 'front' ? entry.pack?.metrics?.front.scale : entry.pack?.metrics?.back.scale})`)
      .join(', ')}. Sections in two metrics files: ${census.metricsTwice.length}.`,
    '',
  )
  // The games against the pack, where both are known.
  const both = entries.filter((entry) => entry.games && 'origin' in entry.games && entry.pack?.hold && entry.pack.metrics)
  const disagreement = (side: 'front' | 'back', axis: 'x' | 'y'): number[] =>
    both
      .filter((entry) => entry.side === side)
      .map((entry) => {
        const scale = side === 'front' ? 1 : 1.5
        const offset = side === 'front' ? entry.pack?.metrics?.front : entry.pack?.metrics?.back
        const origin = entry.games && 'origin' in entry.games ? entry.games.origin : { x: 0, y: 0 }
        const hold = entry.pack?.hold ?? { x: 0, y: 0 }
        return (offset?.[axis] ?? 0) - (hold[axis] - origin[axis]) * scale
      })
  say(
    '### The games against the pack, sprite by sprite',
    '',
    `Where both are known (${both.length} sides: Showdown’s pictures of Generations 1 to 5 whose pack twin has the same box), the pack’s offset minus the gap between the pack’s hold point and the games’ origin, in DS pixels. If the pack placed each picture as the games do, this would be one number a side.`,
    '',
    ...table(
      ['Side', 'Across', 'Down'],
      (['front', 'back'] as const).map((side) => [side, spread(disagreement(side, 'x')), spread(disagreement(side, 'y'))]),
    ),
    '',
    'It is not one number: the pack’s makers set each Pokémon by eye on Essentials’ own bases, and their choices differ from the games’ by up to a dozen pixels in front and several dozen behind. The two sources cannot both be followed.',
    '',
  )

  // Pictures with no sourced point.
  const pointless = entries.filter((entry) => !(entry.games && 'origin' in entry.games) && !(entry.pack?.hold && entry.pack.metrics))
  const kinds = new Map<string, string[]>()
  for (const entry of pointless) {
    const kind = `${entry.set === 'gen5' ? 'still pictures' : 'Showdown’s animated pictures'} of ${entry.num <= 649 ? 'Generations 1 to 5' : 'Generations 6 to 9'}${entry.form ? ', forms' : ''}`
    kinds.set(kind, [...(kinds.get(kind) ?? []), entry.file])
  }
  say(
    '### Pictures with no point from either source',
    '',
    `${pointless.length} of ${entries.length} sides have neither the games’ origin (the games do not have them) nor the pack’s frame (the pack’s picture of them is cut to another box, so its frame cannot be laid on Showdown’s). Decision 487 holds a picture the games lack by the pack’s numbers, which are the pack’s pictures’; these cannot be placed from a source as they are:`,
    '',
    ...table(['Kind', 'Sides', 'Files'], [...kinds].map(([kind, files]) => [kind, String(files.length), files.map((file) => `\`${file}\``).join(', ')])),
    '',
  )

  // 5. Animations.
  say('## 5. Where a move’s animation is centred on each body', '')
  const centreRows: string[][] = []
  for (const side of ['far', 'near'] as const) {
    for (const one of fights.filter((measure) => measure.side === side && measure.backdrop === 'meadow')) {
      const entry = byFile.get(one.url)
      const box = one.box
      const hold = entry?.pack?.hold
      const frame = entry?.pack?.frame
      if (!box || !hold || !frame) continue
      const scale = box.width / one.natural.width
      // The frame as the Pokémon is drawn today: its hold point where the picture puts it.
      const frameMiddle = { x: box.x + hold.x * scale, y: box.y + hold.y * scale - (frame.side * scale) / 2 }
      const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      centreRows.push([side, one.member, `${round(centre.x - frameMiddle.x, 1)}, ${round(centre.y - frameMiddle.y, 1)}`])
    }
  }
  say(
    'Today a move’s animation is centred on the middle of the Pokémon’s drawn box (`use-step-animation.ts`); Essentials centres it on the middle of the Pokémon’s square frame (`004_Scene_PlayAnimations.rb`, `setLineTransform`), for which its animations were drawn. How far today’s centre is from the frame’s middle, the Pokémon drawn as it is today, in DS pixels (across, down):',
    '',
    ...table(['Side', 'Pokémon', 'Today’s centre from the frame’s middle'], centreRows),
    '',
    'So with the camera at rest, today’s centre is the frame’s middle for most Pokémon: the cut box is usually centred in its frame. It is off where the pack’s box is not (Greninja, Hisuian Typhlosion, Kingambit), by up to 22.5 DS pixels.',
    '',
    '**Read in the code, not measured on screen:** the layers a move’s animation is drawn on are siblings of the camera’s layers (`Battle.tsx`, the `AnimationLayerView`s beside the `SceneSpot`s inside `SceneWorld`), so an animation follows where a Pokémon is but not how much the camera enlarges it: while a round is told, the camera closes in on a side (`SHOTS` in `scene-camera.ts`: z 0.15 and 0.1), the Pokémon grows and the animation does not. That alone puts an animation off a body that the camera has enlarged. Decision 483’s work (Black and White’s own camera during a move, `held` on `SceneWorld`) is changing this very place now; it is to be measured on the board once that is in.',
    '',
    'Black and White 2’s own animations (decision 483) are placed from the games’ own points, the origin of section 4 among them; where they put a move on a Pokémon is that work’s to read from the decompilation, and is not measured here.',
    '',
  )
  await writeFile(REPORT_PATH, `${lines.join('\n')}\n`)
  return REPORT_PATH
}
