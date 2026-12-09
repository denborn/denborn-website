import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { generationOf } from '../../src/data/generations.ts'
import type { DataPack } from '../../src/data/types.ts'
import { NO_FILTER, speciesShown } from '../../src/domain/species-search.ts'
import { CAMPAIGN_SCHEMA_VERSION, type CampaignDocument } from '../../src/shared/schema/campaign.ts'
import { DEFAULT_LOOK } from '../../src/shared/schema/look.ts'
import { createPikachu, expectEnemyStep, openCampaign, saveNewCampaign, setCampaign } from './creating.ts'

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
  await page.getByRole('button', { name: 'COPY THE LINK', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Copied.' })).toBeVisible()
  const link = await page.evaluate<string>('navigator.clipboard.readText()')

  // The link opens creation for that campaign: its name, its starting level, its item pack.
  await page.goto(link)
  await createPikachu(page, 'Volt', null)
  await expect(page.getByText('Lv. 5', { exact: true })).toBeVisible()
  await expect(page.getByText('Dawn Patrol', { exact: true })).toBeVisible()
})

test('a changed rule makes the next version once saved, and leaving before that asks first', async ({ page }) => {
  await setCampaign(page, 'Dawn Patrol')
  await expect(page.getByRole('status').filter({ hasText: `Rules version 1 · ${ALL} Pokémon` })).toBeVisible()
  // EDIT opens its making again, everything as it is set (decision 581).
  await page.getByRole('button', { name: 'EDIT', exact: true }).click()
  const save = page.getByRole('button', { name: 'SAVE', exact: true })
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Dawn Patrol')
  await expect(save).toBeDisabled()
  await page.getByRole('tab', { name: 'Character' }).click()
  await page.getByRole('spinbutton', { name: /Starting level/ }).fill('30')
  await expect(page.getByRole('status').filter({ hasText: 'Changes not saved yet.' })).toBeVisible()

  await page.getByRole('button', { name: 'Leave the Pokédex', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('Leave without saving them?')
  await page.getByRole('button', { name: 'STAY', exact: true }).click()
  await save.click()
  // Saved, it is back on its sheet, with the next version of its rules.
  await expect(page.getByRole('status').filter({ hasText: `Rules version 2 · ${ALL} Pokémon` })).toBeVisible()

  // Kept by the browser, not only shown.
  await page.getByRole('button', { name: 'Leave the Pokédex', exact: true }).click()
  await page.reload()
  await expect(page.getByRole('group', { name: 'Campaigns' })).toContainText(`Rules version 2 · ${ALL} Pokémon`)
})

test('the filters make the playable Pokémon, and a handpick keeps some of those they leave (decision 577)', async ({ page }) => {
  await page.goto('/campaigns/new')
  // Named, it lacks nothing: what its foot says from here on is about its Pokémon.
  await page.getByRole('textbox', { name: 'Name' }).fill('Dawn Patrol')
  await page.getByRole('tab', { name: 'Pokémon' }).click()
  await expect(page.getByRole('status', { name: `${ALL} Pokémon`, exact: true })).toBeVisible()

  // A key that goes through its options: every Pokémon, then the legendary ones only.
  const legendaries = page.getByRole('button', { name: /^LEGENDARIES/ })
  await legendaries.click()
  await expect(legendaries).toContainText('ONLY')
  await expect(page.getByRole('status', { name: `${LEGENDARY} Pokémon`, exact: true })).toBeVisible()

  // Picked by hand among those: none, then Mewtwo alone.
  const handpick = page.getByRole('button', { name: 'HANDPICK', exact: true })
  await handpick.click()
  const tray = page.getByRole('dialog', { name: 'HANDPICK' })
  await expect(tray.getByRole('status')).toHaveText(`${LEGENDARY} of ${LEGENDARY}`)
  await tray.getByRole('button', { name: /^NONE/ }).click()
  await expect(tray.getByRole('status')).toHaveText(`0 of ${LEGENDARY}`)
  await tray.getByRole('listbox', { name: 'Pokémon' }).focus()
  await page.keyboard.type('mewtwo')
  await expect(tray.getByRole('option', { name: /Mewtwo/, selected: true })).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(tray.getByRole('status')).toHaveText(`1 of ${LEGENDARY}`)
  await tray.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(page.getByRole('status', { name: '1 Pokémon', exact: true })).toBeVisible()
  await expect(handpick).toHaveAttribute('aria-pressed', 'true')

  // The handpick never brings in a Pokémon the filters leave out: without the legendary ones, nobody is left, and it is said.
  await legendaries.click()
  await expect(legendaries).toContainText('WITHOUT')
  await expect(page.getByRole('status', { name: '0 Pokémon', exact: true })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'No Pokémon is left.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'FINISH', exact: true })).toBeDisabled()
})

test('a campaign made when the game data had only the first generation opens on that generation, and every generation chosen opens them all (decision 602)', async ({ page }) => {
  // As the device keeps one made before the way its Pokémon were chosen was remembered: the species themselves, and nothing else.
  const species = Object.values(pack.species)
    .filter((one) => generationOf(one.num) === 1)
    .sort((a, b) => a.num - b.num)
    .map((one) => one.id)
  const older: CampaignDocument = {
    kind: 'denborn.campaign',
    schemaVersion: CAMPAIGN_SCHEMA_VERSION,
    id: 'e2eCampaign00001',
    revision: 0,
    dataPackVersion: pack.version,
    name: 'Kanto Days',
    look: DEFAULT_LOOK,
    rulesHistory: [{ version: 1, species, startingLevel: 5, startingMoney: 300, natures: 'chosen', forms: 'free', moveAccess: 'level-up', classes: [], items: [] }],
    characters: [],
    encounters: [],
  }
  await page.goto('/')
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [`denborn/campaign/${older.id}`, JSON.stringify(older)] as const)

  await page.goto(`/campaigns/${older.id}/edit`)
  await page.getByRole('tab', { name: 'Pokémon' }).click()
  // Its generation is what is chosen: nothing is picked by hand, and nothing is to save.
  const generations = page.getByRole('button', { name: /^GENERATION/ })
  await expect(generations).toHaveText(/GENERATION\s*1$/)
  await expect(page.getByRole('status', { name: `${species.length} Pokémon`, exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'HANDPICK', exact: true })).not.toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'SAVE', exact: true })).toBeDisabled()

  // Every generation chosen: every Pokémon is playable, in the next version of its rules.
  await generations.click()
  const tray = page.getByRole('dialog', { name: 'GENERATION' })
  await tray.getByRole('button', { name: /^ALL/ }).click()
  await tray.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(page.getByRole('status', { name: `${ALL} Pokémon`, exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'SAVE', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: `Rules version 2 · ${ALL} Pokémon` })).toBeVisible()
})

test('the game master keeps the Pokémon of some generations: a campaign’s, then narrows an enemy’s list to one (decision 378)', async ({ page }) => {
  const second = generation(2)
  const first = generation(1)
  await page.goto('/campaigns/new')
  await page.getByRole('tab', { name: 'Pokémon' }).click()
  // Several generations are kept at once, on a wheel: the second, then the first with it.
  await page.getByRole('button', { name: /^GENERATION/ }).click()
  const tray = page.getByRole('dialog', { name: 'GENERATION' })
  await tray.getByRole('listbox', { name: 'GENERATION' }).focus()
  await page.keyboard.type('Gen 2')
  await expect(tray.getByRole('option', { name: 'Gen 2', selected: true })).toBeVisible()
  await tray.getByRole('button', { name: 'Keep Gen 2', exact: true }).click()
  await tray.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(page.getByRole('status', { name: `${second.count} Pokémon`, exact: true })).toBeVisible()
  // The tray gone, it is opened again: on the generation kept.
  await expect(tray).toBeHidden()
  await page.getByRole('button', { name: /^GENERATION/ }).click()
  await expect(tray.getByRole('option', { name: 'Gen 2', selected: true })).toBeVisible()
  await tray.getByRole('listbox', { name: 'GENERATION' }).focus()
  await page.keyboard.type('Gen 1')
  await expect(tray.getByRole('option', { name: 'Gen 1', selected: true })).toBeVisible()
  await tray.getByRole('button', { name: 'Keep Gen 1', exact: true }).click()
  await tray.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(page.getByRole('status', { name: `${first.count + second.count} Pokémon`, exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /^GENERATION/ })).toContainText('1, 2')

  // An enemy may be any Pokémon of the game data, whatever the campaign lets players create: its list is narrowed by its own filter.
  await page.getByRole('tab', { name: 'Infos' }).click()
  await saveNewCampaign(page, 'Dawn Patrol')
  await openCampaign(page, 'Dawn Patrol')
  await page.getByRole('tab', { name: 'Encounters' }).click()
  await page.getByRole('button', { name: 'NEW', exact: true }).click()
  await page.getByRole('tab', { name: 'Pokémon' }).click()
  await page.getByRole('button', { name: 'NEW', exact: true }).click()
  await expectEnemyStep(page, 'Pokémon')
  // The last generation of the game data, the ninth (decision 387).
  const ninth = generation(9)
  await page.getByRole('button', { name: 'FILTER', exact: true }).click()
  const filters = page.getByRole('dialog')
  await filters.getByRole('button', { name: /^Generation/ }).click()
  await filters.getByRole('button', { name: 'Gen 9', exact: true }).click()
  await filters.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(page.getByRole('option', { name: new RegExp(ninth.first), selected: true })).toBeVisible()
  await expect(page.getByRole('option', { name: new RegExp(first.first) })).toHaveCount(0)
})

test('a campaign leaves as a file, is removed once the question is answered, and comes back in from the file', async ({ page }) => {
  await setCampaign(page, 'Dawn Patrol')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'SAVE ITS FILE', exact: true }).click()
  const file = await (await downloading).path()

  // Asked over its sheet (decision 601): NO changes nothing, and neither does Escape.
  const question = page.getByRole('dialog', { name: 'Remove Dawn Patrol?' })
  await page.getByRole('button', { name: 'REMOVE', exact: true }).click()
  await question.getByRole('button', { name: 'NO', exact: true }).click()
  await expect(question).toBeHidden()
  await page.getByRole('button', { name: 'REMOVE', exact: true }).click()
  await expect(question).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(question).toBeHidden()
  await expect(page.getByRole('button', { name: 'HOST A SESSION', exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'REMOVE', exact: true }).click()
  await question.getByRole('button', { name: 'YES', exact: true }).click()
  // The carousel has nothing left but the way to a new one.
  await expect(page.getByRole('group', { name: 'Campaigns' }).getByRole('button', { name: /^New campaign/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Host a session of the campaign shown' })).toBeDisabled()

  // Shown first, kept only when asked.
  await page.getByRole('button', { name: 'IMPORT', exact: true }).click()
  await page.locator('input[type=file]').setInputFiles(file)
  await expect(page.getByText('Dawn Patrol can be added to this device.')).toBeVisible()
  await page.getByRole('button', { name: 'ADD IT' }).click()
  await expect(page.getByRole('button', { name: 'HOST A SESSION', exact: true })).toBeVisible()

  // The same file again leaves nothing to choose.
  await page.goto('/campaigns/import')
  await page.locator('input[type=file]').setInputFiles(file)
  await expect(page.getByText('Dawn Patrol is already on this device, exactly as it is here.')).toBeVisible()
})
