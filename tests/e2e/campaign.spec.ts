import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { DataPack } from '../../src/data/types.ts'
import { NO_FILTER, speciesShown } from '../../src/domain/species-search.ts'
import { createPikachu, saveNewCampaign, setCampaign } from './creating.ts'

// How many Pokémon the game data has, and how many of them are Legendary or Mythical: counted from the data the build made, as the app counts them.
const pack = JSON.parse(readFileSync(new URL('../../src/data/generated/pack.json', import.meta.url), 'utf8')) as DataPack
const ALL = Object.keys(pack.species).length
const LEGENDARY = speciesShown(pack, { ...NO_FILTER, legendary: 'only' }, 'en').length
/** The Pokémon one generation brought in: how many, and the first of them by number. */
const generation = (number: number) => {
  const shown = speciesShown(pack, { ...NO_FILTER, generation: number }, 'en')
  return { count: shown.length, first: shown[0]?.name.en ?? '' }
}

test('a campaign set by its game master gives a creation link that makes a character', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await setCampaign(page, 'Dawn Patrol')
  await page.getByRole('button', { name: 'COPY THE LINK' }).click()
  await expect(page.getByText('Copied.')).toBeVisible()
  const link = await page.evaluate<string>('navigator.clipboard.readText()')

  // The link opens creation for that campaign: its name, its starting level, its item pack.
  await page.goto(link)
  await createPikachu(page, 'Volt', 'Field kit')
  await expect(page.getByText('Lv. 5', { exact: true })).toBeVisible()
  await expect(page.getByText('Dawn Patrol', { exact: true })).toBeVisible()
})

test('a changed rule makes the next version once saved, and leaving before that asks first', async ({ page }) => {
  await setCampaign(page, 'Dawn Patrol')
  await page.getByRole('button', { name: /^Starting level/ }).click()
  await page.getByRole('spinbutton', { name: 'Starting level' }).fill('30')
  await page.getByRole('button', { name: 'DONE' }).click()
  // The link is of the rules as saved: it gives way while they differ.
  await expect(page.getByText('Changes not saved yet.')).toBeVisible()
  await expect(page.getByText('Creation link · Rules version 1')).toHaveCount(0)

  await page.getByRole('button', { name: 'BACK' }).click()
  await expect(page.getByRole('alert')).toContainText('Leave without saving them?')
  await page.getByRole('button', { name: 'STAY' }).click()
  await page.getByRole('button', { name: 'SAVE THE RULES' }).click()
  await expect(page.getByText('Creation link · Rules version 2')).toBeVisible()

  // Kept by the browser, not only shown.
  await page.getByRole('button', { name: 'BACK' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: /Dawn Patrol/ })).toContainText(`Rules version 2 · ${ALL} Pokémon`)
})

test('filters, then one tap, make exactly the Pokémon shown the playable ones (decision 129)', async ({ page }) => {
  await page.goto('/campaigns/new')
  await page.getByRole('button', { name: /^Pokémon/ }).click()
  await expect(page.getByRole('status')).toHaveText(`${ALL} of ${ALL} playable · ${ALL} shown`)

  // Setting filters changes what is shown, and nothing else.
  await page.getByRole('button', { name: 'FILTERS' }).click()
  await page.getByRole('group', { name: 'Legendary and Mythical' }).getByRole('button', { name: 'ONLY' }).click()
  await expect(page.getByRole('status')).toHaveText(`${ALL} of ${ALL} playable · ${LEGENDARY} shown`)

  await page.getByRole('button', { name: 'KEEP ONLY THE SHOWN' }).click()
  await expect(page.getByRole('status')).toHaveText(`${LEGENDARY} of ${ALL} playable · ${LEGENDARY} shown`)
  await expect(page.getByRole('button', { name: /^Mewtwo/ })).toHaveAttribute('aria-pressed', 'true')

  // With the filter gone, the others are shown again, and are not playable.
  await page.getByRole('group', { name: 'Legendary and Mythical' }).getByRole('button', { name: 'ANY' }).click()
  await expect(page.getByRole('status')).toHaveText(`${LEGENDARY} of ${ALL} playable · ${ALL} shown`)
  await expect(page.getByRole('button', { name: /^Bulbasaur/ })).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('button', { name: 'DONE' }).click()
  await expect(page.getByRole('button', { name: /^Pokémon/ })).toContainText(`${LEGENDARY} of ${ALL}`)
})

test('the game master narrows a list of Pokémon to one generation: a campaign’s, then an enemy’s (decision 378)', async ({ page }) => {
  const second = generation(2)
  const first = generation(1)
  await page.goto('/campaigns/new')
  await page.getByRole('button', { name: /^Pokémon/ }).click()
  await page.getByRole('button', { name: 'FILTERS' }).click()
  await page.getByRole('group', { name: 'Generation' }).getByRole('button', { name: 'GEN 2' }).click()
  await expect(page.getByRole('status')).toHaveText(`${ALL} of ${ALL} playable · ${second.count} shown`)
  await expect(page.getByRole('button', { name: new RegExp(`^${second.first}`) })).toBeVisible()
  await expect(page.getByRole('button', { name: new RegExp(`^${first.first}`) })).toHaveCount(0)
  // The filter is what makes a campaign of some generations only: these, then those added.
  await page.getByRole('button', { name: 'KEEP ONLY THE SHOWN' }).click()
  await page.getByRole('group', { name: 'Generation' }).getByRole('button', { name: 'GEN 1' }).click()
  await page.getByRole('button', { name: 'ADD THE SHOWN' }).click()
  await expect(page.getByRole('status')).toHaveText(`${first.count + second.count} of ${ALL} playable · ${first.count} shown`)
  await page.getByRole('button', { name: 'DONE' }).click()

  // An enemy may be any Pokémon of the game data, whatever the campaign lets players create: its list is narrowed the same way.
  await saveNewCampaign(page, 'Dawn Patrol')
  await page.getByRole('button', { name: 'ENCOUNTERS' }).click()
  await page.getByRole('button', { name: 'NEW', exact: true }).click()
  await page.getByRole('button', { name: 'ADD AN ENEMY' }).click()
  await page.getByRole('button', { name: /^Pokémon/ }).click()
  // The last generation of the game data, the ninth (decision 387).
  const ninth = generation(9)
  await page.getByRole('group', { name: 'Generation' }).getByRole('button', { name: 'GEN 9' }).click()
  await expect(page.getByRole('button', { name: new RegExp(`^${ninth.first}`) })).toBeVisible()
  await expect(page.getByRole('button', { name: new RegExp(`^${first.first}`) })).toHaveCount(0)
  await page.getByRole('group', { name: 'Generation' }).getByRole('button', { name: 'ANY' }).click()
  await expect(page.getByRole('button', { name: new RegExp(`^${first.first}`) })).toBeVisible()
})

test('a campaign leaves as a file, is removed once the question is answered, and comes back in from the file', async ({ page }) => {
  await setCampaign(page, 'Dawn Patrol')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'SAVE ITS FILE' }).click()
  const file = await (await downloading).path()

  // Keeping it changes nothing.
  await page.getByRole('button', { name: 'REMOVE FROM THIS DEVICE' }).click()
  await expect(page.getByRole('heading', { name: 'Remove Dawn Patrol?' })).toBeVisible()
  await page.getByRole('button', { name: 'KEEP IT' }).click()
  await expect(page.getByText('Creation link · Rules version 1')).toBeVisible()

  await page.getByRole('button', { name: 'REMOVE FROM THIS DEVICE' }).click()
  await page.getByRole('button', { name: 'REMOVE', exact: true }).click()
  await expect(page.getByText('No campaign on this device yet.')).toBeVisible()

  // Shown first, kept only when asked.
  await page.getByRole('button', { name: 'IMPORT' }).click()
  await page.locator('input[type=file]').setInputFiles(file)
  await expect(page.getByText('Dawn Patrol can be added to this device.')).toBeVisible()
  await page.getByRole('button', { name: 'ADD IT' }).click()
  await expect(page.getByText('Creation link · Rules version 1')).toBeVisible()

  // The same file again leaves nothing to choose.
  await page.goto('/campaigns/import')
  await page.locator('input[type=file]').setInputFiles(file)
  await expect(page.getByText('Dawn Patrol is already on this device, exactly as it is here.')).toBeVisible()
})
