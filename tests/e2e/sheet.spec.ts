import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { openFile } from '../../src/storage/files.ts'
import { openSheetOf } from './characters.ts'
import { code, createPikachu } from './creating.ts'

test('a kept character opens as its sheet, which gives its file and its QR code', async ({ page }) => {
  await page.goto(`/#${code}`)
  await createPikachu(page, 'Volt')
  await openSheetOf(page, 'Volt')

  // It opens on its profile (decision 365), the first of its tabs (decision 369); each tab is a screen of its own, which says whose sheet it is.
  await expect(page.getByRole('heading', { name: 'Volt · Profile' })).toBeVisible()
  await expect(page.getByRole('tab').first()).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tabpanel')).toContainText('Night Shift')
  // Its class (decision 627): the five features of a Lifekeeper, the one of level 5 lit, the ones to come with their level.
  await page.getByRole('tab', { name: 'Class' }).click()
  await expect(page.getByRole('heading', { name: 'Volt · Class' })).toBeVisible()
  await expect(page.getByRole('tabpanel')).toContainText('Lifekeeper')
  await expect(page.getByRole('tabpanel')).toContainText('Lv. 5 · Lifeline')
  await expect(page.getByRole('option')).toHaveCount(5)
  await page.getByRole('tab', { name: 'Bag' }).click()
  await expect(page.getByRole('heading', { name: 'Volt · Bag' })).toBeVisible()
  await page.getByRole('tab', { name: 'Moves' }).click()
  await expect(page.getByRole('tabpanel')).toContainText('Thunder Shock')
  await expect(page.getByRole('tabpanel')).toContainText('Priority 0')

  await page.getByRole('tab', { name: 'Share' }).click()
  await expect(page.getByRole('img', { name: 'Volt' })).toBeVisible()
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'SAVE ITS FILE' }).click()
  const opened = openFile(readFileSync(await (await downloading).path(), 'utf8'))
  expect(opened).toMatchObject({ kind: 'character', read: { ok: true, value: { nickname: 'Volt', species: 'pikachu', rules: { version: 3 } } } })

  // The sheet has its own address: it opens again from it, from what the device keeps. Its arrow goes back where it was opened from.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Volt · Profile' })).toBeVisible()
  await page.getByRole('button', { name: 'Leave the sheet' }).click()
  await expect(page.getByRole('heading', { name: 'Characters' })).toBeVisible()
})

test('the sheet prints as a page of its own, in place of the screens', async ({ page }) => {
  // The browser's print window cannot be driven: the test only notes that it was asked for.
  await page.addInitScript({ content: `window.print = () => { document.documentElement.dataset.printAsked = 'yes' }` })
  await page.goto(`/#${code}`)
  await createPikachu(page, 'Volt')
  await openSheetOf(page, 'Volt')

  const paper = page.locator('.dn-paper')
  await expect(page.getByRole('tablist')).toBeVisible()
  await expect(paper).toBeHidden()
  await page.getByRole('tab', { name: 'Share' }).click()
  await page.getByRole('button', { name: 'PRINT ITS SHEET' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-print-asked', 'yes')

  // What the printer gets: the paper sheet with the character on it, and none of the screens.
  await page.emulateMedia({ media: 'print' })
  // On paper the window is not held to one screen's height: a sheet longer than a page is not cut.
  await expect(page.getByRole('main')).toHaveCSS('overflow-y', 'visible')
  await expect(paper).toBeVisible()
  await expect(page.getByRole('tablist')).toBeHidden()
  await expect(paper.getByRole('heading', { name: 'Volt' })).toBeVisible()
  await expect(paper).toContainText('Thunder Shock')
  await expect(paper.getByRole('img', { name: 'Volt' })).toBeVisible()
})

test('a character changed in the browser’s storage past its rules gets no sheet, and still gives its file', async ({ page }) => {
  await page.goto(`/#${code}`)
  await createPikachu(page, 'Volt')
  await expect(page.getByRole('heading', { name: 'Characters' })).toBeVisible()
  // Far more TV than level 5 allows, every IV at its highest, written straight into what the browser keeps.
  await page.evaluate(() => {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index)
      if (!key?.startsWith('denborn/character/')) continue
      const character = JSON.parse(localStorage.getItem(key) ?? '{}') as { ivs: Record<string, number> }
      for (const stat of Object.keys(character.ivs)) character.ivs[stat] = 31
      localStorage.setItem(key, JSON.stringify(character))
    }
  })
  await page.reload()
  await openSheetOf(page, 'Volt')

  await expect(page.getByText('This character does not follow its campaign’s rules')).toBeVisible()
  await expect(page.getByRole('tab')).toHaveCount(0)
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'SAVE ITS FILE' }).click()
  const saved = JSON.parse(readFileSync(await (await downloading).path(), 'utf8')) as { nickname: string; ivs: { hp: number } }
  expect(saved).toMatchObject({ nickname: 'Volt', ivs: { hp: 31 } })
})

test('a character is removed only once the question is answered, with its file offered first', async ({ page }) => {
  const askToRemove = async (): Promise<void> => {
    await page.getByRole('tab', { name: 'Share' }).click()
    await page.getByRole('button', { name: 'REMOVE FROM THIS DEVICE' }).click()
    await expect(page.getByRole('heading', { name: 'Remove Volt?' })).toBeVisible()
  }
  await page.goto(`/#${code}`)
  await createPikachu(page, 'Volt')
  await openSheetOf(page, 'Volt')

  // Keeping it changes nothing: back to its sheet.
  await askToRemove()
  await page.getByRole('button', { name: 'KEEP IT' }).click()
  await expect(page.getByRole('heading', { name: /^Volt · / })).toBeVisible()

  await askToRemove()
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'SAVE ITS FILE' }).click()
  expect(openFile(readFileSync(await (await downloading).path(), 'utf8'))).toMatchObject({ kind: 'character', read: { ok: true, value: { nickname: 'Volt' } } })
  await page.getByRole('button', { name: 'REMOVE', exact: true }).click()

  await expect(page.getByRole('heading', { name: 'Characters' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Volt/ })).toHaveCount(0)
  // Gone from what the browser keeps, not only from the screen.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Characters' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Volt/ })).toHaveCount(0)
})

test('points left to place are placed from the sheet, on this device, for good', async ({ page }) => {
  await page.goto(`/#${code}`)
  await createPikachu(page, 'Volt')
  await openSheetOf(page, 'Volt')

  // Made without placing its TV: the profile, which the sheet opens on, says what waits, and PLACE opens the Pokédex's points screen (decision 327).
  await expect(page.getByRole('tabpanel')).toContainText('4 roleplay points, 15 TV')
  await page.getByRole('button', { name: 'PLACE', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Volt: points · Roleplay attributes' })).toBeVisible()
  await page.getByRole('tab', { name: 'Training Value' }).click()
  await page.getByRole('group', { name: /^TV/ }).getByRole('button', { name: 'Raise Speed' }).click()
  await page.getByRole('button', { name: 'PLACE', exact: true }).click()
  const question = page.getByRole('dialog')
  await expect(question.getByRole('alert')).toHaveText('Place this point? It can never be moved.')
  await question.getByRole('button', { name: 'PLACE', exact: true }).click()

  // Back on the sheet, one TV fewer waits; the device keeps it, its Speed raised by one IV.
  await expect(page.getByRole('heading', { name: 'Volt · Profile' })).toBeVisible()
  await expect(page.getByRole('tabpanel')).toContainText('4 roleplay points, 14 TV')
  const speed = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((name) => name.startsWith('denborn/character/'))
    return key ? (JSON.parse(localStorage.getItem(key) ?? '{}') as { ivs: { spe: number } }).ivs.spe : undefined
  })
  expect(speed).toBe(1)
})

test('the address of a character this device does not keep says so', async ({ page }) => {
  await page.goto('/characters/nobodyAtAll00000')
  await expect(page.getByText('This character is not on this device.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'SAVE ITS FILE' })).toHaveCount(0)
})
