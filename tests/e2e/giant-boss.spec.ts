import { type Locator, expect, test } from '@playwright/test'
import { openTools, said } from './fighting.ts'
import { ask, inSession, table } from './hosting.ts'

/** What a line of TOOLS says of a Pokémon's HP. */
async function hpOf(row: Locator): Promise<{ hp: number; max: number }> {
  const [, hp, max] = /HP (\d+)\/(\d+)/.exec(await row.innerText()) ?? []
  if (!hp || !max) throw new Error('The row gives no HP')
  return { hp: Number(hp), max: Number(max) }
}

test('the playtest’s boss: an enemy that starts Gigantamaxed is giant from the first round, through a reload, its moves Max Moves (decisions 559 to 571)', async ({ page: gm }) => {
  const done = gm.getByRole('button', { name: 'DONE' })
  const { player, code } = await table(gm)

  // The game master makes the boss: a Meowth that starts the fight Gigantamaxed.
  await gm.getByRole('button', { name: 'NEW ENCOUNTER' }).click()
  await gm.getByRole('button', { name: /^Name/ }).click()
  await gm.getByRole('textbox', { name: 'Name' }).fill('Le pactole')
  await done.click()
  await gm.getByRole('button', { name: 'ADD AN ENEMY' }).click()
  await gm.getByRole('button', { name: /^Pokémon/ }).click()
  await gm.getByRole('searchbox').fill('meowth')
  await gm.getByRole('button', { name: /^Meowth/ }).first().click()
  await done.click()
  await gm.getByRole('button', { name: /^Name, gender/ }).click()
  await gm.getByRole('button', { name: /^Male/ }).click()
  await gm.getByRole('button', { name: /^Jolly/ }).click()
  await gm.getByRole('button', { name: /^Pickup/ }).click()
  await done.click()
  await gm.getByRole('button', { name: /^Moves/ }).click()
  await gm.getByRole('button', { name: /^Take Down/ }).click()
  await gm.getByRole('button', { name: /^Growl/ }).click()
  await done.click()
  await gm.getByRole('button', { name: /^Starts as/ }).click()
  await gm.getByRole('button', { name: /^Gigantamaxed/ }).click()
  await done.click()
  await expect(gm.getByRole('button', { name: /^Starts as/ })).toContainText('Gigantamaxed')
  await done.click()
  await gm.getByRole('button', { name: 'SAVE THE ENCOUNTER' }).click()
  await gm.getByRole('button', { name: 'BACK' }).click()

  await ask(player, code)
  await gm.getByRole('group', { name: 'Volt' }).getByRole('button', { name: 'LET IN' }).click()
  await inSession(player)
  await gm.getByRole('button', { name: /^Le pactole/ }).click()
  await gm.getByRole('button', { name: 'LAUNCH' }).click()
  await said(gm, 'What will Meowth do?', 30_000)
  await said(player, 'What will Volt do?')

  // Giant from the first round: its HP whole, its moves Max Moves, its G-Max Move among them.
  await openTools(gm, 'Le pactole · Round 1')
  const boss = gm.getByRole('button', { name: /^A · Meowth/ })
  const first = await hpOf(boss)
  expect(first.hp).toBe(first.max)
  await boss.click()
  await gm.getByRole('button', { name: 'FIGHT' }).click()
  await expect(gm.getByRole('button', { name: /^G-Max Gold Rush/ })).toBeVisible()
  await expect(gm.getByRole('button', { name: /^Max Guard/ })).toBeVisible()
  await expect(gm.getByRole('button', { name: /^Take Down/ })).toBeHidden()

  // A round with no luck in it: the boss guards first, and the player's strike is stopped.
  await player.getByRole('button', { name: 'FIGHT' }).click()
  await player.getByRole('button', { name: /Thunder Shock/ }).click()
  await player.getByRole('group', { name: 'FOES' }).getByRole('button').first().click()
  await said(player, 'Volt is ready. Waiting for the others…')
  await gm.getByRole('button', { name: /^Max Guard/ }).click()
  for (const page of [gm, player]) {
    await expect(page.getByRole('listitem').filter({ hasText: 'used Max Guard!' }).first()).toBeVisible()
    await page.getByRole('button', { name: 'SKIP' }).click()
  }

  // The game master's page reloads: the fight is taken up again, the boss still giant, its HP as they were, out of the same whole.
  await said(gm, 'What will Meowth do?')
  await openTools(gm, 'Le pactole · Round 2')
  const kept = await hpOf(gm.getByRole('button', { name: /^A · Meowth/ }))
  expect(kept).toEqual(first)
  await gm.reload()
  await said(gm, 'What will Meowth do?', 30_000)
  await openTools(gm, 'Le pactole · Round 2')
  expect(await hpOf(gm.getByRole('button', { name: /^A · Meowth/ }))).toEqual(kept)
  await gm.getByRole('button', { name: /^A · Meowth/ }).click()
  await gm.getByRole('button', { name: 'FIGHT' }).click()
  await expect(gm.getByRole('button', { name: /^G-Max Gold Rush/ })).toBeVisible()
})
