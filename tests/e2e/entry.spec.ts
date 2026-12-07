import { type Page, expect, test } from '@playwright/test'
import { settled } from './accessible.ts'
import { openTools, recordScreens, said, screensDid } from './fighting.ts'
import { inSession, readyToLaunch } from './hosting.ts'

/** The game master and a player, ready to launch "The quarry"; both pages keep a list of what their screens did from the moment they opened. */
async function ready(gm: Page): Promise<Page> {
  await recordScreens(gm)
  return readyToLaunch(gm, { before: recordScreens })
}

/**
 * How long a step that waits for a screen is given here. These tests keep two phones in a fight and bring the game master back
 * to it: each time its 3D scene is built anew, and with the other tests running at once a screen can take longer than the usual
 * 5 s to come and settle.
 */
const BUSY = 20_000

/** What the page's screens did from the `from`th thing on, once they are at rest. */
async function didSince(page: Page, from: number): Promise<string[]> {
  await settled(page, BUSY)
  return (await screensDid(page)).slice(from)
}

/** Plays a track of the wheel for everyone: brought to the middle by typing its name, then PLAY. */
async function play(gm: Page, typed: string, playing: string): Promise<void> {
  await settled(gm, BUSY)
  await gm.getByRole('listbox', { name: 'Tracks' }).focus()
  await gm.keyboard.type(typed)
  await expect(gm.getByRole('option', { name: new RegExp(`^${playing}`, 'i'), selected: true })).toBeVisible({ timeout: BUSY })
  await gm.getByRole('button', { name: 'PLAY', exact: true }).click()
  await expect(gm.getByText(`Playing: ${playing}`)).toBeVisible({ timeout: BUSY })
}

test('a fight’s entry plays once as it starts, never on coming back from a page opened during it nor on opening the app again, and again for the next fight (decisions 527 and 528)', async ({ page: gm }) => {
  const player = await ready(gm)
  const [gmBefore, playerBefore] = [(await screensDid(gm)).length, (await screensDid(player)).length]

  await gm.getByRole('button', { name: 'LAUNCH' }).click()
  await said(gm, 'What will Pikachu do?', 30_000)
  await said(player, 'What will Volt do?', BUSY)
  // From the session's screen and from the hub, the fight takes both screens once, with no other screen in between.
  expect.soft(await didSince(gm, gmBefore)).toEqual(['entry'])
  expect.soft(await didSince(player, playerBefore)).toEqual(['entry'])

  // The fight's music changed, then back to the fight: it is told to the player's phone too.
  await openTools(gm, 'The quarry · Round 1', BUSY)
  await gm.getByRole('button', { name: 'MUSIC', exact: true }).click()
  await play(gm, 'silence', 'silence')
  await gm.getByRole('button', { name: 'Back to the session', exact: true }).click()
  await openTools(gm, 'The quarry · Round 1', BUSY)

  // An encounter prepared from the session during the fight, and back: the session's page opens again, on the fight.
  await gm.getByRole('button', { name: 'THE SESSION' }).click()
  await gm.getByRole('button', { name: 'NEW ENCOUNTER' }).click()
  await expect(gm.getByRole('button', { name: 'ADD AN ENEMY' })).toBeVisible({ timeout: BUSY })
  await gm.getByRole('button', { name: 'BACK', exact: true }).click()
  await said(gm, 'What will Pikachu do?', BUSY)

  expect.soft(await didSince(gm, gmBefore)).toEqual(['entry'])
  expect.soft(await didSince(player, playerBefore)).toEqual(['entry'])

  // The encounter ended, the next fight of the session is entered as the first was.
  await openTools(gm, 'The quarry · Round 1', BUSY)
  await gm.getByRole('button', { name: 'END THE ENCOUNTER' }).click()
  await gm.getByRole('button', { name: 'AWARD AND END' }).click()
  await expect(gm.locator('.dn-join__code')).toBeVisible({ timeout: BUSY })
  await inSession(player, BUSY)
  await gm.getByRole('button', { name: /^The quarry/ }).click()
  await gm.getByRole('button', { name: 'LAUNCH' }).click()
  await said(gm, 'What will Pikachu do?', 30_000)
  await said(player, 'What will Volt do?', BUSY)
  expect.soft(await didSince(gm, gmBefore)).toEqual(['entry', 'entry'])
  expect.soft(await didSince(player, playerBefore)).toEqual(['entry', 'entry'])

  // Each phone opens the app again during the fight: the app's loading screen first, while its code and data load again; then the
  // fight, under way already, with no slabs.
  for (const [page, asked] of [
    [gm, 'What will Pikachu do?'],
    [player, 'What will Volt do?'],
  ] as const) {
    await page.reload()
    await said(page, asked, 30_000)
    expect.soft(await didSince(page, 0)).not.toContain('entry')
  }
})

test.describe('with the battle’s messages slow to come', () => {
  // The game master's phone has no service worker: every file comes from the network, where the test can hold one back.
  test.use({ serviceWorkers: 'block' })

  test('a fight that starts before the battle’s messages came waits for them on its own screens, after its entry, never on the app’s loading screen (decision 527)', async ({ page: gm }) => {
    let release = (): void => undefined
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    await gm.route('**/battle-text-*.json', async (route) => {
      await held
      await route.continue()
    })
    const player = await ready(gm)
    const before = (await screensDid(gm)).length

    await gm.getByRole('button', { name: 'LAUNCH' }).click()
    // The screens at rest on whatever shows while the messages are held back; then they come.
    await expect.poll(async () => (await screensDid(gm)).length, { timeout: BUSY }).toBeGreaterThan(before)
    await settled(gm, BUSY)
    release()
    await said(gm, 'What will Pikachu do?', 30_000)
    await said(player, 'What will Volt do?', BUSY)
    expect.soft(await didSince(gm, before)).toEqual(['entry'])
  })
})
