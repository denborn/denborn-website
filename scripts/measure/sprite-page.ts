/**
 * The board's measures (decision 482): every place a battle sprite is drawn,
 * with the panel of Pokémon on it (`src/app/SpritePlacement.stories.tsx`),
 * opened in a browser at three screens, and each sprite measured where it is
 * drawn: how many DS pixels a pixel of its picture takes, and on a fight where
 * it is against the base's middle. Read from a static build of the board, so
 * that nothing changes under the measures while they are taken; the board
 * draws the rules' outlines over a fight itself, from the census taken before
 * it was built (`tmp/sprite-placement/holds.json`).
 */
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { type Server, createServer } from 'node:http'
import { createRequire } from 'node:module'
import { extname, join, normalize } from 'node:path'
import type { Browser } from '@playwright/test'
import { BATTLE_BACKDROPS } from '../../src/data/battle-backdrops.ts'
import { ROOT } from '../data/lib/pinned.ts'

export const PAGE_PATH = join(ROOT, 'tmp/sprite-placement/page.json')
/** The measures taken before decision 482's changes: what `--check` holds the places that must not move to. */
export const BASELINE_PATH = join(ROOT, 'tmp/sprite-placement/baseline.json')
const OUT = join(ROOT, 'tmp/sprite-placement')
const BUILT = join(OUT, 'storybook')
const STORY = 'screens-sprite-placement--places'

/** The screens measured: the owner's own at the DS's widest, a denser one, and a phone. */
export const SCREENS = [
  { name: '480 px, 1 device pixel a pixel', width: 480, ratio: 1 },
  { name: '480 px, 2 device pixels a pixel', width: 480, ratio: 2 },
  { name: 'Pixel 7 (412 px, 2.625)', width: 412, ratio: 2.625 },
] as const

export const PLACES = ['fight', 'creation', 'recap', 'list', 'portrait', 'paper', 'plain', 'encounter-scene', 'encounter-hub', 'encounter-enemy'] as const

/** One sprite as measured on the page. */
export interface SpriteMeasure {
  member: string
  place: string
  screen: string
  side?: string
  backdrop?: string
  /** The picture it was drawn with, and whether it is the one it should be (not MissingNo. standing in). */
  url: string
  expected: boolean
  natural: { width: number; height: number }
  /** Its drawn box, in DS pixels from its screen's corner; nothing outside a DS screen (the paper sheet). */
  box?: { x: number; y: number; width: number; height: number }
  /** DS pixels a pixel of its picture takes; outside a DS screen, CSS pixels. */
  scale: number
  inScreen: boolean
  /** The DS screen it is drawn on, by its spoken name: a place may draw one Pokémon on both screens (the list: the showcase, and the plain on top). */
  screenLabel: string | null
  /** The kind of that screen (`scene`, `den`, `dex`, `menu`…): what tells a place's two screens apart. */
  screenKind: string | null
  /** On a fight, the marks of the board: the base's middle and the point it stands on today, in DS pixels. */
  marks?: Record<string, { x: number; y: number }>
}

/** Read in the page: every sprite of the board, measured. A string, as the scripts are type-checked without the browser's types. */
const MEASURE = `(() => {
  const out = []
  for (const figure of document.querySelectorAll('[data-measure]')) {
    for (const span of figure.querySelectorAll('span.dn-sprite')) {
      const img = span.querySelector(':scope > img')
      if (!img) continue
      const rect = span.getBoundingClientRect()
      // A picture kept loaded but not drawn (the list's Pokémon from behind, ready for when it turns): not measured.
      if (rect.width === 0 || rect.height === 0) continue
      const screen = span.closest('.dn-screen')
      let unit = 1, left = 0, top = 0
      if (screen) {
        const style = getComputedStyle(screen)
        const inner = screen.getBoundingClientRect()
        unit = (screen.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)) / 256
        left = inner.left + parseFloat(style.paddingLeft) + screen.clientLeft
        top = inner.top + parseFloat(style.paddingTop) + screen.clientTop
      }
      const marks = {}
      if (screen) for (const mark of screen.querySelectorAll('[data-mark]')) {
        const at = mark.getBoundingClientRect()
        marks[mark.getAttribute('data-mark')] = { x: (at.left - left) / unit, y: (at.top - top) / unit }
      }
      const url = new URL(img.currentSrc || img.src).pathname
      out.push({
        member: figure.getAttribute('data-measure'),
        place: figure.getAttribute('data-place'),
        url,
        expected: url === figure.getAttribute('data-url'),
        natural: { width: img.naturalWidth, height: img.naturalHeight },
        box: screen ? { x: (rect.left - left) / unit, y: (rect.top - top) / unit, width: rect.width / unit, height: rect.height / unit } : undefined,
        scale: rect.width / img.naturalWidth / unit,
        inScreen: Boolean(screen),
        screenLabel: screen ? screen.getAttribute('aria-label') : null,
        screenKind: screen ? ((screen.className.match(/dn-screen--([a-z]+)/) || [])[1] || null) : null,
        marks: Object.keys(marks).length ? marks : undefined,
      })
    }
  }
  return out
})()`


/**
 * Each Pokémon of the page drawn: what the measures wait for. A place that draws another picture than the Pokémon's own
 * (creation shows no female picture) is drawn all the same: the measure says so, it does not wait for it.
 */
const READY = `(() => {
  const figures = [...document.querySelectorAll('[data-measure]')]
  if (figures.length === 0) return false
  return figures.every((figure) => [...figure.querySelectorAll('span.dn-sprite > img')].some((img) => img.complete && img.naturalWidth > 0 && img.closest('span.dn-sprite').getBoundingClientRect().width > 0))
})()`

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' }

/** Serves a folder on a free port of this machine. */
async function serve(folder: string): Promise<{ server: Server; base: string }> {
  const server = createServer((request, response) => {
    const path = normalize(decodeURIComponent((request.url ?? '/').split('?')[0] ?? '/'))
    const file = join(folder, path.endsWith('/') ? `${path}index.html` : path)
    if (!file.startsWith(folder)) {
      response.writeHead(403).end()
      return
    }
    readFile(file)
      .then((bytes) => response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(bytes))
      .catch(() => response.writeHead(404).end())
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('No port to serve the board on')
  return { server, base: `http://127.0.0.1:${address.port}` }
}

/** What the measures were taken on: the commit, and the files changed in the tree then. */
function stamp(): { commit: string; changed: string[] } {
  const git = (...args: string[]): string => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim()
  return { commit: git('rev-parse', 'HEAD'), changed: git('status', '--short').split('\n').filter((line) => line !== '') }
}

/** One page of the board, measured and photographed. */
async function measurePage(browser: Browser, base: string, screen: (typeof SCREENS)[number], args: Record<string, string>, picture: string): Promise<SpriteMeasure[]> {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1200 }, deviceScaleFactor: screen.ratio, reducedMotion: 'reduce' })
  const page = await context.newPage()
  const query = Object.entries({ ...args, width: String(screen.width) })
    .map(([key, value]) => `${key}:${value}`)
    .join(';')
  await page.goto(`${base}/iframe.html?id=${STORY}&viewMode=story&args=${query}`)
  await page.waitForFunction(READY, undefined, { timeout: 60_000 })
  // The canvases standing for held pictures are drawn after the pictures are there: a frame for them.
  await page.waitForTimeout(500)
  const measured = (await page.evaluate<SpriteMeasure[]>(MEASURE)).map((one) => ({ ...one, screen: screen.name, ...(args.side ? { side: args.side } : {}), ...(args.backdrop ? { backdrop: args.backdrop } : {}) }))
  await page.screenshot({ path: picture, fullPage: true })
  await context.close()
  return measured
}

/**
 * The places that must not move (decisions 486 and 490): a fight and the encounter's scene, which the 2.5D scene's work
 * places now, and the plain's walkers, already at one size, also on the list's top screen. By place, and for the list,
 * the kind of screen.
 */
export const KEPT: readonly { place: string; screenKind?: string; sizeOnly?: true }[] = [
  { place: 'fight' },
  { place: 'encounter-scene' },
  // The plain's walkers pick their spots at random (`wander.ts`): only their size is held.
  { place: 'plain', sizeOnly: true },
  { place: 'list', screenKind: 'scene', sizeOnly: true },
]

const keyOf = (one: SpriteMeasure): string => [one.member, one.place, one.screen, one.side ?? '', one.backdrop ?? '', one.screenKind ?? ''].join(' | ')

/**
 * Where a place that must not move has moved since the baseline: each sprite whose box or scale is off by more than a
 * hundredth of a DS pixel; for a place whose Pokémon wander, its size only.
 */
export function movedSince(baseline: readonly SpriteMeasure[], measures: readonly SpriteMeasure[]): string[] {
  const keptBy = (one: SpriteMeasure): (typeof KEPT)[number] | undefined => KEPT.find((place) => place.place === one.place && (place.screenKind === undefined || place.screenKind === one.screenKind))
  const kept = (one: SpriteMeasure): boolean => keptBy(one) !== undefined
  const now = new Map(measures.filter(kept).map((one) => [keyOf(one), one]))
  const moved: string[] = []
  for (const before of baseline.filter(kept)) {
    const after = now.get(keyOf(before))
    if (!after) {
      moved.push(`${keyOf(before)}: no longer drawn`)
      continue
    }
    const off = (a: number | undefined, b: number | undefined): boolean => Math.abs((a ?? 0) - (b ?? 0)) > 0.01
    const placed = keptBy(before)?.sizeOnly !== true && (off(before.box?.x, after.box?.x) || off(before.box?.y, after.box?.y))
    if (placed || off(before.scale, after.scale) || off(before.box?.width, after.box?.width) || off(before.box?.height, after.box?.height)) {
      moved.push(`${keyOf(before)}: ${JSON.stringify(before.box)} ×${before.scale} → ${JSON.stringify(after.box)} ×${after.scale}`)
    }
  }
  return moved
}

export async function runPage(options: { build: boolean; only?: string | undefined }): Promise<SpriteMeasure[]> {
  if (options.build || !existsSync(join(BUILT, 'iframe.html'))) execFileSync('pnpm', ['exec', 'storybook', 'build', '--quiet', '--output-dir', BUILT], { cwd: ROOT, stdio: 'inherit' })
  const require = createRequire(join(ROOT, 'package.json'))
  const { chromium } = require('@playwright/test') as typeof import('@playwright/test')
  const { server, base } = await serve(BUILT)
  const browser = await chromium.launch()
  const pictures = join(OUT, 'pictures')
  await mkdir(pictures, { recursive: true })
  const measures: SpriteMeasure[] = []
  try {
    for (const [index, screen] of SCREENS.entries()) {
      for (const place of PLACES.filter((one) => options.only === undefined || one === options.only)) {
        // A fight is measured on every backdrop and side at the owner's screen; on the others, on the meadow.
        const fights: { side?: string; backdrop?: string }[] =
          place !== 'fight' ? [{}] : BATTLE_BACKDROPS.filter((backdrop) => index === 0 || backdrop.id === 'meadow').flatMap((backdrop) => [{ side: 'far', backdrop: backdrop.id }, { side: 'near', backdrop: backdrop.id }])
        for (const extra of fights) {
          const args: Record<string, string> = { place, ...(extra.side ? { side: extra.side } : {}), ...(extra.backdrop ? { backdrop: extra.backdrop } : {}) }
          const name = [place, extra.side, extra.backdrop, `${screen.width}x${screen.ratio}`].filter(Boolean).join('-')
          console.log(`Measuring ${name}`)
          measures.push(...(await measurePage(browser, base, screen, args, join(pictures, `${name}.png`))))
        }
      }
    }
  } finally {
    await browser.close()
    server.close()
  }
  // One place measured alone does not take the place of the whole run's measures.
  const path = options.only === undefined ? PAGE_PATH : PAGE_PATH.replace(/\.json$/, `-${options.only}.json`)
  await writeFile(path, JSON.stringify({ taken: new Date().toISOString(), on: stamp(), measures }, null, 1))
  return measures
}
