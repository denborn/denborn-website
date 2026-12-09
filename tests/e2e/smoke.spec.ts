import { readdirSync, readFileSync } from 'node:fs'
import { type Page, expect, test } from '@playwright/test'
import { battleSpriteUrls } from '../../src/data/sprites.ts'
import type { DataPack } from '../../src/data/types.ts'
import { spritesToKeep } from '../../src/pwa/sprite-needs.ts'
import { keep } from './characters.ts'
import { pikachu } from './creating.ts'
import { openHome } from './home.ts'

// The game data the build made: what a device is to keep is worked out from it, as the app does.
const pack = JSON.parse(readFileSync(new URL('../../src/data/generated/pack.json', import.meta.url), 'utf8')) as DataPack

// The first visit keeps the app for offline use in two stages (decisions 181 and 385): the app, the game data and the
// battle engine, then, in the background, the sprites of what the device plays. On a real network that takes a while, so
// "Ready" is waited for patiently.
const CACHED = { timeout: 120_000 }

/** How a request for a file ends in the page: its status, or 0 when nothing answers. */
const statusOf = (page: Page, path: string): Promise<number> => page.evaluate(async (url) => fetch(url).then((response) => response.status, () => 0), path)
/** How many sprites the page has kept for offline use. Written as the browser reads it: these tests are checked without a browser's own types. */
const spritesKept = (page: Page): Promise<number> =>
  page.evaluate<number>(`(async () => {
    const name = (await caches.keys()).find((cache) => cache.startsWith('denborn-sprites-'))
    return name === undefined ? 0 : (await (await caches.open(name)).keys()).length
  })()`)

test('the app caches itself and reloads with no network, and keeps every sprite once it is asked to', async ({ page, context }) => {
  await openHome(page)
  await expect(page.getByRole('heading', { name: 'Denborn', level: 1 })).toBeVisible()

  // The Options say where it stands: "Ready" alone once the service worker has stored the app, and the page the sprites
  // of what the device plays. A device that keeps nothing yet has none to fetch.
  await page.getByRole('button', { name: /OPTIONS/ }).click()
  await expect(page.getByText('Ready', { exact: true })).toBeVisible(CACHED)
  expect(await spritesKept(page)).toBe(0)

  // Asked to keep them all (decision 385), it fetches every sprite of the game data: as many as the Options say there are.
  const all = Number(/All of them: (\d+) files/.exec((await page.getByText(/All of them: \d+ files/).textContent()) ?? '')?.[1])
  expect(all).toBeGreaterThan(0)
  await page.getByRole('radio', { name: 'EVERY SPRITE' }).click()
  await expect.poll(() => spritesKept(page), CACHED).toBe(all)
  await expect(page.getByText('Ready', { exact: true })).toBeVisible()

  await context.setOffline(true)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Denborn', level: 1 })).toBeVisible()
  // A page other than the first is served offline too, with the game data, its choice and a sprite.
  await page.goto('/options')
  await expect(page.getByText('Ready', { exact: true })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'EVERY SPRITE' })).toBeChecked()
  await expect(page.getByText(/^\d+ Pokémon, \d+ moves \(/)).toBeVisible()
  expect(await statusOf(page, '/sprites/gen5ani/pikachu.gif')).toBe(200)
})

test('a device fetches ahead the sprites of what it plays, and no others', async ({ page, context }) => {
  // A character is kept on the device: its sprites and those of what it may become are the ones to keep.
  const volt = pikachu('Volt', 'e2eCharacter0001')
  const wanted = spritesToKeep(pack, { characters: [volt], enemies: [] }, false)
  expect(wanted.length).toBeGreaterThan(0)
  await keep(page, volt)
  await page.goto('/options')
  await expect.poll(() => spritesKept(page), CACHED).toBe(wanted.length)
  await expect(page.getByText('Ready', { exact: true })).toBeVisible(CACHED)

  // Offline, on a page opened from what the device keeps, each of them is there; the sprite of a Pokémon it does not play is not.
  await context.setOffline(true)
  await page.goto('/options')
  await expect(page.getByText('Ready', { exact: true })).toBeVisible()
  for (const url of wanted) expect(await statusOf(page, url), url).toBe(200)
  const another = battleSpriteUrls(Object.values(pack.species)).find((url) => !wanted.includes(url)) ?? ''
  expect(await statusOf(page, another), another).toBe(0)
})

test('a sprite the device does not keep ahead is MissingNo. with no network, comes when it is shown with one, and is kept then', async ({ page, context }) => {
  await page.route('**/sprites/**/*.gif', (route) => route.abort())
  await openHome(page)
  await page.getByRole('button', { name: /OPTIONS/ }).click()
  await expect(page.getByText('Ready', { exact: true })).toBeVisible(CACHED)
  await page.getByRole('button', { name: 'BACK' }).click()
  // A new campaign's icon may be a Pokémon's sprite: Bulbasaur's, on the wheel of icons, is MissingNo. for now.
  await page.getByRole('button', { name: /CAMPAIGNS/ }).click()
  await page.getByRole('button', { name: 'NEW', exact: true }).click()
  await showBulbasaur(page)
  await expect(page.locator('img[src="/missingno.gif"]')).toHaveCount(1)

  // With no network at all the app still opens, with the game data.
  await context.setOffline(true)
  await page.reload()
  await showBulbasaur(page)
  await expect(page.locator('img[src="/missingno.gif"]')).toHaveCount(1)

  // The network is back: shown again, it comes as itself, and stays on the device from then on.
  await page.unroute('**/sprites/**/*.gif')
  await context.setOffline(false)
  await page.reload()
  await showBulbasaur(page)
  await expect(page.locator('img[src="/sprites/gen5ani/bulbasaur.gif"]')).toBeVisible()
  await expect(page.locator('img[src="/missingno.gif"]')).toHaveCount(0)
  await context.setOffline(true)
  await page.reload()
  await showBulbasaur(page)
  await expect(page.locator('img[src="/sprites/gen5ani/bulbasaur.gif"]')).toBeVisible()
  await expect(page.locator('img[src="/missingno.gif"]')).toHaveCount(0)
})

/** On a new campaign's page: opens the wheel of its icons, narrows it to sprites, and brings Bulbasaur's to its middle, where it is shown. */
async function showBulbasaur(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Icon/ }).click()
  const kind = page.getByRole('button', { name: /^KIND/ })
  for (const word of ['OBJECT', 'POKÉMON', 'SPRITE']) {
    await kind.click()
    await expect(kind).toContainText(word)
  }
  await page.getByRole('listbox', { name: 'Icon' }).focus()
  await page.keyboard.type('bulba')
  await expect(page.getByRole('option', { name: /^Bulbasaur/, selected: true })).toBeVisible()
  // The picture is the one the wheel rests on.
  await expect(page.getByRole('status').filter({ hasText: 'Bulbasaur' })).toBeVisible()
}

test('the battle engine is fetched on demand and runs with no network once cached', async ({ page, context }) => {
  const engineRequests: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/assets/self-check-')) engineRequests.push(request.url())
  })

  await page.goto('/options')
  await expect(page.getByText('Ready', { exact: true })).toBeVisible(CACHED)
  // The page itself never asks for the engine: only the offline cache has fetched it, in the background.
  expect(engineRequests).toEqual([])

  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button', { name: 'Check the engine' }).click()
  await expect(page.getByText(/^Working \(\d+ rounds in \d+ ms\)$/)).toBeVisible()
})

test('a part of the app that is fetched when first opened takes the focus on its title once it is there', async ({ page }) => {
  await openHome(page)
  // A game master's pages are not part of what a visit starts with: the first click fetches them.
  await page.getByRole('button', { name: /CAMPAIGNS/ }).click()
  await expect(page.getByRole('heading', { name: 'Campaigns' })).toBeFocused()
  await page.getByRole('button', { name: 'BACK' }).click()
  // The campaigns keep the den (decision 572): back on the home its top screen carries on, title and all, and the focus goes to
  // the first thing the menu offers, as it does coming back from the list of characters.
  await expect(page.getByRole('button', { name: /CHARACTERS/ })).toBeFocused()
  await page.getByRole('button', { name: /CHARACTERS/ }).click()
  await expect(page.getByRole('heading', { name: 'Characters' })).toBeFocused()
})

test('every icon the app names for a phone and for a browser is a picture that is there', async ({ page }) => {
  await page.goto('/')
  const manifest = (await (await page.request.get('/manifest.webmanifest')).json()) as { icons: { src: string }[] }
  const linked = [await page.locator('link[rel="icon"]').getAttribute('href'), await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')]
  const named = [...manifest.icons.map((icon) => icon.src), ...linked.map((href) => href ?? '')]
  expect(named).toEqual(['/icon-192.png', '/icon-512.png', '/icon-maskable-512.png', '/icon-32.png', '/apple-touch-icon.png'])
  // A file that is missing would be answered with the app's own page: its type tells.
  for (const src of named) expect((await page.request.get(src)).headers()['content-type'], src).toBe('image/png')
})

// Workers Builds once put an old public/ back over the commit: the live site served the den's icons long after the ball had
// replaced them (decision 209). Run against the live site, this tells.
const PUBLIC = new URL('../../public/', import.meta.url)

test('every file of public/ is served as the repository has it', async ({ request }) => {
  const files = readdirSync(PUBLIC, { withFileTypes: true }).filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
  for (const { name } of files) {
    const served = await (await request.get(`/${name}`)).body()
    expect(served.equals(readFileSync(new URL(name, PUBLIC))), name).toBe(true)
  }
})

test('a frame makes the round trip through the Worker and Durable Object', async ({ page }) => {
  await page.goto('/options')
  await page.getByRole('button', { name: 'Check the relay' }).click()
  await expect(page.getByText(/^Reachable \(\d+ ms\)$/)).toBeVisible()
})

test('the language switch changes the interface and is remembered', async ({ page }) => {
  await page.goto('/options')
  await page.getByRole('radio', { name: 'Français' }).click()
  await expect(page.getByRole('heading', { name: 'Vérification du système' })).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Vérification du système' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
})
