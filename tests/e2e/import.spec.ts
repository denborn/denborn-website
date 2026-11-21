import { type Page, expect, test } from '@playwright/test'
import { encodeCharacterCode, qrForm } from '../../src/shared/codec/codes.ts'
import { expectAccessible } from './accessible.ts'
import { openSheetOf, strip } from './characters.ts'
import { code, createPikachu, invitation, pikachu } from './creating.ts'

/** The Pokédollars of the one character the browser keeps. */
async function moneyKept(page: Page): Promise<number | undefined> {
  return page.evaluate(() => {
    const key = Object.keys(localStorage).find((name) => name.startsWith('denborn/character/'))
    return key ? (JSON.parse(localStorage.getItem(key) ?? '{}') as { money?: number }).money : undefined
  })
}

test('a character saved as a file comes back in from that file', async ({ page }) => {
  await page.goto(`/#${code}`)
  await createPikachu(page, 'Volt')
  await openSheetOf(page, 'Volt')
  await page.getByRole('tab', { name: 'Share' }).click()
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'SAVE ITS FILE' }).click()
  const file = await (await downloading).path()

  // The browser loses the character, as when its storage is cleared.
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) if (key.startsWith('denborn/character/')) localStorage.removeItem(key)
  })
  await page.goto('/characters')
  await expect(page.getByRole('button', { name: /Volt/ })).toHaveCount(0)

  await page.getByRole('button', { name: 'IMPORT' }).click()
  await page.locator('input[type=file]').setInputFiles(file)
  // Shown first, once it has come down the den's light, and kept only when asked.
  await expect(page.getByText('Volt can be added to this device.')).toBeVisible()
  expect(await moneyKept(page)).toBeUndefined()
  await expectAccessible(page, 'import: a character read')
  await page.getByRole('button', { name: 'IMPORT' }).click()

  // Once it has sunk into the den, the list takes the import's place, with it the one shown (decision 334).
  await expect(page.getByRole('heading', { name: 'Characters' })).toBeVisible()
  await expect(strip(page).getByRole('button', { name: 'Volt', exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(await moneyKept(page)).toBeDefined()
})

test('a character already here has both copies’ figures side by side, and is replaced only when asked', async ({ page }) => {
  const volt = pikachu('Volt', 'e2eCharacter0001')
  const voltCode = encodeCharacterCode(volt)
  const bringIn = async (): Promise<void> => {
    await page.goto('/characters/import')
    await page.getByRole('textbox', { name: 'Its link or code' }).fill(voltCode)
    await page.getByRole('button', { name: 'OPEN' }).click()
  }

  await page.goto(`/#${code}`)
  await expect(page.getByRole('heading', { name: 'Choose a Pokémon' })).toBeVisible()
  // The device keeps a copy that went on playing: saved more times, and richer.
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [
    `denborn/character/${volt.id}`,
    JSON.stringify({ ...volt, rules: invitation.rules, revision: 2, money: volt.money + 250 }),
  ] as const)

  await bringIn()
  await expect(page.getByText('The copy kept here is more recent.')).toBeVisible()
  await expect(page.getByRole('cell', { name: String(volt.money + 250) })).toBeVisible()
  await expectAccessible(page, 'import: two copies of one character')
  // SHEET opens the copy kept here, which stays as it is (decision 335).
  await page.getByRole('button', { name: 'SHEET' }).click()
  await expect(page.getByRole('heading', { name: 'Volt' })).toBeVisible()
  expect(await moneyKept(page)).toBe(volt.money + 250)

  await bringIn()
  await page.getByRole('button', { name: 'REPLACE' }).click()
  await expect(page.getByRole('heading', { name: 'Characters' })).toBeVisible()
  expect(await moneyKept(page)).toBe(volt.money)

  // Once the two are alike there is nothing left to choose: SHEET takes IMPORT's place.
  await bringIn()
  await expect(page.getByText('Volt is already on this device, exactly as it is here.')).toBeVisible()
  await page.getByRole('button', { name: 'SHEET' }).click()
  await expect(page.getByRole('heading', { name: 'Volt' })).toBeVisible()
})

test('a character’s link opens the import screen, and needs its campaign’s rules on the device', async ({ page }) => {
  const link = `/#${qrForm(encodeCharacterCode(pikachu('Volt', 'e2eCharacter0001')))}`
  await page.goto(link)
  // The code leaves the address once it is taken.
  await expect(page).toHaveURL(/\/characters\/import$/)
  await expect(page.getByText('The rules of its campaign are not on this device.')).toBeVisible()

  // Once the campaign's creation link was opened here, the same link shows the character.
  await page.goto(`/#${code}`)
  await expect(page.getByRole('heading', { name: 'Choose a Pokémon' })).toBeVisible()
  await page.goto(link)
  await expect(page.getByText('Volt can be added to this device.')).toBeVisible()
})

test('a camera that is refused says so and leaves the other ways in', async ({ page }) => {
  await page.addInitScript({ content: `navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('refused', 'NotAllowedError'))` })
  await page.goto('/characters/import')
  await page.getByRole('button', { name: 'SCAN A QR CODE' }).click()
  await expect(page.getByRole('alert')).toContainText('The camera is not allowed for this app.')
  await expect(page.getByRole('button', { name: 'CHOOSE A FILE' })).toBeVisible()
})
