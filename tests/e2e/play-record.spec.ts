import { expect, test } from '@playwright/test'
import { openSheetOf } from './characters.ts'
import { ask, table } from './hosting.ts'

test('a character keeps the day it was made and its time in sessions, shown on its profile as the games show play time (decision 328)', async ({ page: gm }) => {
  const { player, code } = await table(gm)
  const kept = () =>
    player.evaluate(() => {
      const key = Object.keys(localStorage).find((name) => name.startsWith('denborn/character/'))
      return key ? (JSON.parse(localStorage.getItem(key) ?? '{}') as { createdOn?: string; sessionSeconds?: number }) : {}
    })
  // Made on this device: its day is written, and it has no time in sessions yet.
  expect(await kept()).toMatchObject({ createdOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) })
  expect((await kept()).sessionSeconds).toBeUndefined()

  // The player's clock is held, so that the time counted is known; the page's timers still run, the relay's among them.
  const joined = new Date('2026-11-20T18:00:00')
  await player.clock.setFixedTime(joined)
  await ask(player, code)
  await gm.getByRole('group', { name: 'Volt' }).getByRole('button', { name: 'LET IN' }).click()
  await expect(player.getByText('Volt (you)')).toBeVisible()

  // Three hours and twenty minutes later, screen on or off, the player leaves the session's page: the time is written down.
  await player.clock.setFixedTime(new Date(joined.getTime() + (3 * 60 + 20) * 60_000))
  await player.goto('/characters')
  await expect.poll(async () => (await kept()).sessionSeconds).toBe(12_000)

  await openSheetOf(player, 'Volt')
  await player.getByRole('tab', { name: 'Profile' }).click()
  const profile = player.getByRole('tabpanel')
  await expect(profile).toContainText('Time in sessions3:20')
  await expect(profile).toContainText('Created on')
})
