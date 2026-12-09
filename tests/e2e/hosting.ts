/** What the browser tests of a session share: a game master hosting on one phone, a player with a character on another. */
import { type Page, devices, expect } from '@playwright/test'
import { settled } from './accessible.ts'
import { strip } from './characters.ts'
import { createPikachu, creationLink, draftEncounter, saveEncounter, setCampaign } from './creating.ts'
import { openHome } from './home.ts'

/** What is done to a player's phone before it first opens the app. */
export interface PlayerPhone {
  before?: (player: Page) => Promise<void>
}

/** The join code over the game master's den. */
export const hostCode = (gm: Page) => gm.locator('.dn-host-code__code')

/** On a campaign's sheet: hosts a session of it, and gives its join code once the hub is there. */
export async function host(gm: Page): Promise<string> {
  await gm.getByRole('button', { name: 'HOST A SESSION', exact: true }).click()
  const code = await hostCode(gm).innerText()
  expect(code).toMatch(/^[2-9A-Z]{6}$/)
  return code
}

/**
 * A game master hosting a campaign on one phone and a player with a character
 * of that campaign on another: two browsers that share nothing but the relay.
 */
export async function table(gm: Page, phone: PlayerPhone = {}): Promise<{ player: Page; code: string; link: string }> {
  await setCampaign(gm, 'Dawn Patrol')
  const link = await creationLink(gm)
  const code = await host(gm)
  return { player: await newPlayer(gm, link, 'Volt', phone), code, link }
}

/** Another phone, with a Pikachu of the campaign made from its creation link. */
export async function newPlayer(gm: Page, link: string, name: string, phone: PlayerPhone = {}): Promise<Page> {
  const browser = gm.context().browser()
  if (!browser) throw new Error('No browser to open the player’s phone in')
  const player = await (await browser.newContext({ ...devices['Pixel 7'], locale: 'en-US' })).newPage()
  await phone.before?.(player)
  await player.goto(link)
  await createPikachu(player, name, null)
  return player
}

/** On the game master's hub: a player asking to come in is an event; its question is answered LET IN (decision 583). */
export async function letIn(gm: Page, name = 'Volt'): Promise<void> {
  await gm.getByRole('button', { name: `${name} asks to come in`, exact: true }).click()
  await gm.getByRole('dialog').getByRole('button', { name: 'LET IN', exact: true }).click()
  await expect(gm.getByRole('button', { name: `${name} asks to come in`, exact: true })).toBeHidden()
}

/** On the game master's hub: a player asking to come in is refused. */
export async function refuse(gm: Page, name = 'Volt'): Promise<void> {
  await gm.getByRole('button', { name: `${name} asks to come in`, exact: true }).click()
  await gm.getByRole('dialog').getByRole('button', { name: 'REFUSE', exact: true }).click()
}

/** From a page the game master's hub opened, back to the hub. */
export async function backToHub(gm: Page): Promise<void> {
  await gm.getByRole('button', { name: 'Back to the session', exact: true }).click()
  await expect(gm.getByRole('group', { name: 'What you can do' })).toBeVisible()
}

/** On the game master's hub: how many are in the party, said under PARTY once it is shown. */
export async function partyIs(gm: Page, count: number): Promise<void> {
  await showOption(gm, 'PARTY')
  await expect(gm.getByText(`Party: ${count} of 6`)).toBeVisible()
}

/** On the game master's hub: opens the party, where a member's row says whether it is here, and the line beside it what it is. */
export async function memberIs(gm: Page, name: string, what: string, there: 'here' | 'away' = 'here'): Promise<void> {
  await openOption(gm, 'PARTY')
  await expect(gm.getByRole('option', { name: new RegExp(`^${name}`) })).toContainText(there)
  await expect(gm.getByText(what)).toBeVisible()
  await backToHub(gm)
}

/** On the game master's hub: opens the campaign's encounters, on their wheel. */
export async function openEncounters(gm: Page): Promise<void> {
  await openOption(gm, 'ENCOUNTERS')
  await expect(gm.getByRole('listbox', { name: 'Encounters' })).toBeVisible()
}

/** On the wheel of encounters: brings one to its middle by typing its name there. */
export async function lookAtEncounter(gm: Page, name: string): Promise<void> {
  await gm.getByRole('listbox', { name: 'Encounters' }).focus()
  await gm.keyboard.type(name)
  await expect(gm.getByRole('option', { name: new RegExp(`^${name}`), selected: true })).toBeVisible()
}

/** From the game master's hub: opens the page of a new encounter, which comes back to the session once saved. */
export async function newEncounter(gm: Page): Promise<void> {
  await openEncounters(gm)
  await gm.getByRole('listbox', { name: 'Encounters' }).focus()
  await gm.keyboard.press('End')
  await expect(gm.getByRole('option', { name: 'New encounter', selected: true })).toBeVisible()
  await gm.getByRole('button', { name: 'NEW', exact: true }).click()
  await expect(gm.getByRole('tab', { name: 'Their Bag' })).toBeVisible()
}

/**
 * The game master hosting Dawn Patrol with Volt let into the party from another phone, and the encounter "The quarry" (one
 * Pikachu) prepared and in the middle of the encounters' wheel, ready to launch. Gives the player's phone.
 */
export async function readyToLaunch(gm: Page, phone: PlayerPhone = {}): Promise<Page> {
  const { player, code } = await table(gm, phone)
  await newEncounter(gm)
  await draftEncounter(gm, 'The quarry')
  await saveEncounter(gm)
  await ask(player, code)
  await letIn(gm)
  await inSession(player)
  await openEncounters(gm)
  await lookAtEncounter(gm, 'The quarry')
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
