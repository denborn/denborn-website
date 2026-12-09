import { type Page, expect, test } from '@playwright/test'
import { draftEncounter, expectEnemyStep, setCampaign } from './creating.ts'

/** On an enemy's steps: goes to one of them by the bar. */
async function toStep(page: Page, name: string): Promise<void> {
  await page.getByRole('navigation', { name: 'Steps of the enemy' }).getByRole('button', { name, exact: true }).click()
  await expectEnemyStep(page, name)
}

test('an encounter prepared from its campaign’s sheet is kept with the campaign, and leaving before it is saved asks first', async ({ page }) => {
  const save = page.getByRole('button', { name: 'SAVE', exact: true })
  const tray = page.getByRole('dialog')
  await setCampaign(page, 'Dawn Patrol')
  // Its encounters are a tab of its sheet, on a wheel that ends with the way to a new one (decision 581).
  await page.getByRole('tab', { name: 'Encounters' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'No encounter is prepared yet.' })).toBeVisible()
  await page.getByRole('button', { name: 'NEW', exact: true }).click()
  await expect(save).toBeDisabled()
  await expect(page.getByRole('status').filter({ hasText: 'Give it a name.' })).toBeVisible()

  await draftEncounter(page, 'The quarry')
  // An enemy starts at the level characters start at (decision 142), a minion.
  await expect(page.getByText('Pikachu · Lv. 5 · MINION')).toBeVisible()

  // EDIT opens its steps again, any of them: a move may be given PP Ups, and the line under it says the PP it then has.
  await page.getByRole('button', { name: 'EDIT', exact: true }).click()
  await toStep(page, 'Moves')
  await page.getByRole('button', { name: 'PP UPS', exact: true }).click()
  await tray.getByRole('button', { name: 'One more PP Up for Thunder Shock' }).click()
  await expect(tray.getByText('36 PP in place of 30')).toBeVisible()
  await tray.getByRole('button', { name: 'Close', exact: true }).click()
  // Its class, on a key that goes through them: a minion, an elite, a boss.
  await toStep(page, 'In a fight')
  const mobClass = page.getByRole('button', { name: /^Class/ })
  await mobClass.click()
  await expect(mobClass).toContainText('ELITE')
  await mobClass.click()
  await expect(mobClass).toContainText('BOSS')
  await page.getByRole('button', { name: 'DONE', exact: true }).click()
  await expect(page.getByText('Pikachu · Lv. 5 · BOSS')).toBeVisible()

  // Where it is fought, when, and under which weather (decisions 246, 275, 515, 521, 523 and 538): a new encounter is in its
  // campaign's place, the forest, at noon; another place is brought to the middle of the Pokédex's wheel, where it rests and is
  // the encounter's; the hour is set an hour at a time, and a weather that changes the fight is marked.
  await page.getByRole('tab', { name: 'Infos' }).click()
  const place = page.getByRole('button', { name: /^Place/ })
  await expect(place).toContainText('Forest')
  await expect(page.getByRole('status').filter({ hasText: '12 PM: daylight.' })).toBeVisible()
  await place.click()
  await page.getByRole('listbox', { name: 'Place' }).focus()
  await page.keyboard.type('Desert')
  await expect(page.getByRole('option', { name: /^Desert/, selected: true })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'Desert' })).toBeVisible()
  await page.getByRole('button', { name: 'DONE', exact: true }).click()
  await expect(place).toContainText('Desert')
  await page.getByRole('button', { name: 'An hour later' }).click()
  await expect(page.getByRole('spinbutton', { name: /Hour of the day/ })).toHaveValue('13')
  await expect(page.getByRole('status').filter({ hasText: '1 PM: daylight.' })).toBeVisible()
  const weather = page.getByRole('button', { name: /^Weather/ })
  await weather.click()
  // Brought to the middle by typing its name there, its mark first.
  await page.getByRole('listbox', { name: 'Weather' }).focus()
  await page.keyboard.type('*sand')
  await expect(page.getByRole('option', { name: /^\*Sandstorm/, selected: true })).toBeVisible()
  await page.getByRole('button', { name: 'DONE', exact: true }).click()
  await expect(weather).toContainText('*Sandstorm')

  // Leaving with changes asks first, by the bar's arrow and by the browser's own way back alike.
  await page.getByRole('button', { name: 'Leave the Pokédex', exact: true }).click()
  await expect(tray).toContainText('Leave without saving them?')
  await page.getByRole('button', { name: 'STAY', exact: true }).click()
  await page.goBack()
  await expect(tray).toContainText('Leave without saving them?')
  await page.getByRole('button', { name: 'STAY', exact: true }).click()

  // Saved, it is back on its campaign's sheet, among its encounters.
  await save.click()
  const quarry = page.getByRole('option', { name: /^The quarry/ })
  await expect(quarry).toBeVisible()
  await expect(page.getByText('1 enemy · Lv. 5')).toBeVisible()
  await expect(page.getByText('Desert · 1 PM · Sandstorm')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('status').filter({ hasText: '1 encounter is prepared.' })).toBeVisible()

  // Kept as it was made, and removed once the question is answered.
  await page.getByRole('button', { name: 'OPEN', exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('The quarry')
  await expect(page.getByRole('button', { name: /^Weather/ })).toContainText('*Sandstorm')
  await page.getByRole('tab', { name: 'Pokémon' }).click()
  await expect(page.getByText('Pikachu · Lv. 5 · BOSS')).toBeVisible()
  await page.getByRole('button', { name: 'EDIT', exact: true }).click()
  await toStep(page, 'Moves')
  await expect(page.getByRole('button', { name: 'PP UPS', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Back to the encounter', exact: true }).click()
  await page.getByRole('tab', { name: 'Infos' }).click()
  await page.getByRole('button', { name: 'REMOVE THIS ENCOUNTER' }).click()
  await tray.getByRole('button', { name: 'REMOVE', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'No encounter is prepared yet.' })).toBeVisible()
  await expect(quarry).toBeHidden()
})
