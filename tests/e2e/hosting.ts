/** What the browser tests of a session share: a game master hosting on one phone, a player with a character on another. */
import { type Page, devices, expect } from '@playwright/test'
import { settled } from './accessible.ts'
import { strip } from './characters.ts'
import { createPikachu, draftEncounter, setCampaign } from './creating.ts'
import { openHome } from './home.ts'

/** What is done to a player's phone before it first opens the app. */
export interface PlayerPhone {
  before?: (player: Page) => Promise<void>
}

/**
 * A game master hosting a campaign on one phone and a player with a character
 * of that campaign on another: two browsers that share nothing but the relay.
 */
export async function table(gm: Page, phone: PlayerPhone = {}): Promise<{ player: Page; code: string; link: string }> {
  await setCampaign(gm, 'Dawn Patrol')
  const link = await gm.locator('.dn-link').innerText()
  await gm.getByRole('button', { name: 'HOST A SESSION' }).click()
  const code = await gm.locator('.dn-join__code').innerText()
  expect(code).toMatch(/^[2-9A-Z]{6}$/)
  return { player: await newPlayer(gm, link, 'Volt', phone), code, link }
}

/** Another phone, with a Pikachu of the campaign made from its creation link. */
export async function newPlayer(gm: Page, link: string, name: string, phone: PlayerPhone = {}): Promise<Page> {
  const browser = gm.context().browser()
  if (!browser) throw new Error('No browser to open the player’s phone in')
  const player = await (await browser.newContext({ ...devices['Pixel 7'], locale: 'en-US' })).newPage()
  await phone.before?.(player)
  await player.goto(link)
  await createPikachu(player, name, 'Field kit')
  return player
}

/**
 * The game master hosting Dawn Patrol with Volt let into the party from another phone, and the encounter "The quarry" (one
 * Pikachu) prepared and picked, ready to launch. Gives the player's phone.
 */
export async function readyToLaunch(gm: Page, phone: PlayerPhone = {}): Promise<Page> {
  const { player, code } = await table(gm, phone)
  await gm.getByRole('button', { name: 'NEW ENCOUNTER' }).click()
  await draftEncounter(gm, 'The quarry')
  await gm.getByRole('button', { name: 'DONE' }).click()
  await gm.getByRole('button', { name: 'SAVE THE ENCOUNTER' }).click()
  await gm.getByRole('button', { name: 'BACK' }).click()
  await ask(player, code)
  await gm.getByRole('group', { name: 'Volt' }).getByRole('button', { name: 'LET IN' }).click()
  await inSession(player)
  await gm.getByRole('button', { name: /^The quarry/ }).click()
  return player
}

/** The player joins with the code and asks to come in with their character, Volt unless named otherwise. */
export async function ask(player: Page, code: string, name = 'Volt'): Promise<void> {
  await openHome(player)
  await player.getByRole('button', { name: 'JOIN', exact: true }).click()
  await player.getByRole('textbox', { name: 'Join code' }).fill(code)
  await player.getByRole('button', { name: 'JOIN', exact: true }).click()
  // Only the characters made for the campaign being played are offered (decision 359).
  await expect(player.getByRole('heading', { name: 'Choose a character of Dawn Patrol' })).toBeVisible()
  await choose(player, name)
}

/** In the waiting room: shows the character of that name, picked in the strip, and asks to come in with it. */
export async function choose(player: Page, name = 'Volt'): Promise<void> {
  const pick = strip(player).getByRole('button', { name, exact: true })
  await pick.click()
  await expect(pick).toHaveAttribute('aria-pressed', 'true')
  await player.getByRole('button', { name: 'CHOOSE', exact: true }).click()
}

/** The player's request is in front of the game master: the popup that waits is over the choice. */
export async function waiting(player: Page): Promise<void> {
  await expect(player.getByRole('dialog')).toContainText('WAITING FOR APPROVAL')
}

/** How long a page that reloads is given to be back in its session: the app starts again, then reaches the session again. */
export const AFTER_RELOAD = 20_000

/** The player is in the session: its hub is there. After a reload, give it `AFTER_RELOAD`. */
export async function inSession(player: Page, timeout?: number): Promise<void> {
  await expect(player.getByRole('heading', { name: 'In the session of Dawn Patrol' })).toBeVisible(timeout === undefined ? undefined : { timeout })
  await expect(player.getByRole('group', { name: 'What you can do' })).toBeVisible()
}

/** Opens one of the hub's options by its word: picked in the strip, then pressed where it is shown. */
export async function openOption(player: Page, word: string): Promise<void> {
  const pick = player.getByRole('list', { name: 'All the options' }).getByRole('button', { name: word, exact: true })
  await pick.click()
  await expect(pick).toHaveAttribute('aria-pressed', 'true')
  await player.getByRole('group', { name: 'What you can do' }).getByRole('button', { name: new RegExp(`^${word}`) }).click()
}

/** Shows one of the hub's options, picked in the strip, without opening it: what it would open now is said under it. */
export async function showOption(player: Page, word: string): Promise<void> {
  const pick = player.getByRole('list', { name: 'All the options' }).getByRole('button', { name: word, exact: true })
  await pick.click()
  await expect(pick).toHaveAttribute('aria-pressed', 'true')
}

/** Opens what an event of the hub says (decision 361), and expects it to say `sentence`; then OK. */
export async function readEvent(player: Page, word: string, sentence: string): Promise<void> {
  await player.getByRole('button', { name: word, exact: true }).click()
  await expect(player.getByRole('dialog')).toContainText(sentence)
  await player.getByRole('dialog').getByRole('button', { name: 'OK', exact: true }).click()
  await expect(player.getByRole('button', { name: word, exact: true })).toBeHidden()
}

/** In a Bag of the Pokédex: brings an item to the middle of its wheel by a press on its row, once the screen is at rest. */
export async function lookAtItem(player: Page, name: string): Promise<void> {
  const bag = player.getByRole('listbox', { name: 'What it holds and what its Bag carries' })
  const row = bag.getByRole('option', { name: new RegExp(`^${name}`) })
  // The Bag's screen first, then its rest: asked the other way round, a screen that has not started to change yet counts as at rest,
  // and the row is then pressed while it flies in.
  await expect(row).toBeVisible()
  await settled(player)
  // The rows are under the clear surface that scrolls: the press lands on that surface, which works out the row under it.
  await row.click({ force: true })
  await expect(row).toHaveAttribute('aria-selected', 'true')
}
