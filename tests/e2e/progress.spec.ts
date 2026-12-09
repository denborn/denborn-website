import { expect, test } from '@playwright/test'
import { settled } from './accessible.ts'
import { openSheetOf } from './characters.ts'
import { PIKACHU, draftEncounter, saveEncounter } from './creating.ts'
import { openTools, said } from './fighting.ts'
import { openHome } from './home.ts'
import { AFTER_RELOAD, ask, inSession, letIn, lookAtEncounter, lookAtItem, memberIs, newEncounter, newPlayer, openEncounters, openOption, readEvent, showOption, table } from './hosting.ts'

test('between two fights a character places points, receives what the game master gives, evolves, rests, changes what it holds and uses a move', async ({ page: gm }) => {
  const { player, code } = await table(gm)
  await ask(player, code)
  await letIn(gm)
  await inSession(player)
  const options = player.getByRole('list', { name: 'All the options' })
  // No rest was started, so no event offers the Pokémon Center (decision 361).
  await expect(player.getByRole('button', { name: 'POKÉMON CENTER' })).toBeHidden()

  // Points: a level-5 character made without placing any has all of them left. Two go to Speed, for good.
  await showOption(player, 'LEVEL UP')
  await expect(player.getByText('To place: 15 TV · 4 roleplay')).toBeVisible()
  await openOption(player, 'LEVEL UP')
  // The Pokédex's points screen, the one the sheet opens too (decision 327): a tab for each kind of point left, roleplay first.
  await expect(player.getByRole('heading', { name: 'Volt: points · Roleplay attributes' })).toBeVisible()
  await player.getByRole('tab', { name: 'Training Value' }).click()
  const tv = player.getByRole('group', { name: /^TV/ })
  await expect(player.getByRole('button', { name: 'PLACE', exact: true })).toBeDisabled()
  await tv.getByRole('button', { name: 'Raise Speed' }).click()
  await tv.getByRole('button', { name: 'Raise Speed' }).click()
  await expect(player.getByRole('group', { name: /^TV: 13 left to place/ })).toBeVisible()
  await player.getByRole('button', { name: 'PLACE', exact: true }).click()
  const question = player.getByRole('dialog')
  await expect(question.getByRole('alert')).toHaveText('Place these 2 points? They can never be moved.')
  await question.getByRole('button', { name: 'PLACE', exact: true }).click()
  await expect(player.getByText('The points are placed.')).toBeVisible()
  // What is placed is now the lowest Speed goes.
  await expect(tv.getByRole('button', { name: 'Lower Speed' })).toBeDisabled()
  await player.getByRole('button', { name: 'Leave without placing' }).click()
  await showOption(player, 'LEVEL UP')
  await expect(player.getByText('To place: 13 TV · 4 roleplay')).toBeVisible()

  // The game master gives EXP, a Thunder Stone and Leftovers by hand; the player is told, and the level follows.
  await openOption(gm, 'PARTY')
  await expect(gm.getByRole('option', { name: /^Volt/, selected: true })).toBeVisible()
  await gm.getByRole('button', { name: 'GIVE OR TAKE' }).click()
  await expect(gm.getByRole('heading', { name: 'Give or take: Volt' })).toBeVisible()
  await expect(gm.getByRole('button', { name: 'CONFIRM' })).toBeDisabled()
  await gm.getByRole('textbox', { name: 'EXP to give' }).fill('300')
  await expect(gm.getByText('Reaches level 7.')).toBeVisible()
  for (const [typed, name] of [['thunder stone', /^Thunder Stone/], ['leftovers', /^Leftovers/]] as const) {
    await gm.getByRole('searchbox', { name: 'Add an item' }).fill(typed)
    await gm.getByRole('button', { name }).click()
  }
  await gm.getByRole('button', { name: 'CONFIRM' }).click()
  // Back on the hub, which says so where its events are.
  await expect(gm.getByText('Volt’s sheet is changed. Its player is told.')).toBeVisible()
  await memberIs(gm, 'Volt', 'Pikachu · Lv. 7')
  await readEvent(player, 'NOTICE', 'The game master gave Volt: 300 EXP, Thunder Stone ×1, Leftovers ×1. Volt is now level 7!')

  // Evolution: the stone is in its Bag now, so EVOLVE is among the options; it is asked about in a popup, with what it uses up.
  await showOption(player, 'EVOLVE')
  await expect(player.getByText('Ready to evolve into Raichu.')).toBeVisible()
  await openOption(player, 'EVOLVE')
  // A Pikachu may become Raichu or an Alolan Raichu, its player's pick (decision 392): which, then the question.
  await expect(player.getByRole('dialog').getByRole('button', { name: 'Alolan Raichu', exact: true })).toBeVisible()
  await player.getByRole('dialog').getByRole('button', { name: 'Raichu', exact: true }).click()
  const evolving = player.getByRole('dialog')
  await expect(evolving).toContainText('Evolve Volt into Raichu?')
  await expect(evolving).toContainText('Used up: Thunder Stone ×1.')
  await evolving.getByRole('button', { name: 'YES', exact: true }).click()
  // It is played on the den, then said there (decision 366); nothing is left to evolve into, so the option goes.
  await expect(player.getByText('Volt has evolved!')).toBeVisible({ timeout: 15_000 })
  await memberIs(gm, 'Volt', 'Raichu · Lv. 7')
  await expect(options.getByRole('button', { name: 'EVOLVE', exact: true })).toBeHidden()

  // The Bag, in the Pokédex (decision 364): the stone is gone; Leftovers can be held, then put away; a Potion would do nothing for a Pokémon at full HP.
  await openOption(player, 'BAG')
  await expect(player.getByRole('heading', { name: 'Volt: Bag' })).toBeVisible()
  const bag = player.getByRole('listbox', { name: 'What it holds and what its Bag carries' })
  await expect(bag.getByRole('option', { name: /^Thunder Stone/ })).toHaveCount(0)
  await lookAtItem(player, 'Leftovers')
  await player.getByRole('button', { name: 'HOLD', exact: true }).click()
  await expect(player.getByText('Volt now holds: Leftovers.')).toBeVisible()
  await lookAtItem(player, 'Potion')
  await player.getByRole('button', { name: 'USE', exact: true }).click()
  const whom = player.getByRole('dialog')
  await expect(whom).toContainText('Potion: on whom?')
  await expect(whom.getByRole('button', { name: /^Volt \(you\)/ })).toBeDisabled()
  await whom.getByRole('button', { name: 'Close' }).click()
  // What it holds is the first row of the wheel, its lamp lit.
  await lookAtItem(player, 'Leftovers')
  await player.getByRole('button', { name: 'PUT AWAY' }).click()
  await expect(player.getByText('Volt now holds nothing.')).toBeVisible()
  await player.getByRole('button', { name: 'Back to the session' }).click()
  await inSession(player)

  // A rest: the game master starts it, and Volt's player chooses its Ability again, once.
  await openOption(gm, 'PARTY')
  await expect(gm.getByRole('option', { name: /^Volt/, selected: true })).toBeVisible()
  await gm.getByRole('button', { name: 'REST', exact: true }).click()
  await expect(gm.getByRole('status').filter({ hasText: 'Volt rested at the Pokémon Center' })).toBeVisible()
  await expect(gm.getByText('Raichu · Lv. 7 · resting')).toBeVisible()
  await player.getByRole('button', { name: 'POKÉMON CENTER' }).click()
  await expect(player.getByRole('heading', { name: 'Volt: Pokémon Center' })).toBeVisible()
  await player.getByRole('button', { name: /^Lightning Rod/ }).click()
  await player.getByRole('button', { name: 'CONFIRM' }).click()
  await expect(player.getByText('Its Ability and its moves are set. The rest is over.')).toBeVisible()
  await expect(gm.getByText('Raichu · Lv. 7 · resting')).toBeHidden()
  await player.getByRole('button', { name: 'BACK' }).click()
  await inSession(player)
  await expect(player.getByRole('button', { name: 'POKÉMON CENTER' })).toBeHidden()

  // Everything asked was the game master's side's to grant, and the device keeps the copy it gave back: a reload shows the same sheet.
  await player.reload()
  await inSession(player, AFTER_RELOAD)
  await expect(options.getByRole('button', { name: 'LEVEL UP', exact: true })).toBeVisible()

  // Its moves, the hub's first option (decision 680): outside a fight too, a move used spends a PP. USE asks first, and NO spends nothing.
  await openOption(player, 'MOVES')
  await expect(player.getByRole('heading', { name: 'Volt: moves' })).toBeVisible()
  const moves = player.getByRole('listbox', { name: 'Its moves' })
  await expect(moves.getByRole('option', { name: /^Thunder Shock.*30\/30$/ })).toBeVisible()
  await player.getByRole('button', { name: 'USE', exact: true }).click()
  await expect(player.getByRole('dialog')).toContainText('Use Thunder Shock?')
  await player.getByRole('dialog').getByRole('button', { name: 'NO', exact: true }).click()
  await expect(player.getByRole('dialog')).toBeHidden()
  await expect(moves.getByRole('option', { name: /^Thunder Shock.*30\/30$/ })).toBeVisible()
  await player.getByRole('button', { name: 'USE', exact: true }).click()
  await player.getByRole('dialog').getByRole('button', { name: 'YES', exact: true }).click()
  await expect(player.getByText('Volt used Thunder Shock!')).toBeVisible()
  await expect(moves.getByRole('option', { name: /^Thunder Shock.*29\/30$/ })).toBeVisible()
  // The PP spent is the game master's side's copy, which the device keeps.
  await player.getByRole('button', { name: 'Back to the session' }).click()
  await inSession(player)
  await player.reload()
  await inSession(player, AFTER_RELOAD)
  await openOption(player, 'MOVES')
  await expect(moves.getByRole('option', { name: /^Thunder Shock.*29\/30$/ })).toBeVisible()
  await player.getByRole('button', { name: 'Back to the session' }).click()
  await inSession(player)
  await openHome(player)
  await player.getByRole('button', { name: /CHARACTERS/ }).click()
  await openSheetOf(player, 'Volt')
  // The sheet opens on its profile (decision 365), which names the Ability as the top screen does.
  await expect(player.getByRole('tabpanel').getByText('Lightning Rod', { exact: true })).toBeVisible()
  await player.getByRole('tab', { name: 'Matchups and evolution' }).click()
  await expect(player.getByText('Raichu has no evolution to come.')).toBeVisible()
})

test('a Pokémon downed in a fight stays down after it, its Bag opens to its teammate, and a Revive given by the game master brings it back', async ({ page: gm }) => {
  test.setTimeout(120_000)
  const { player: volt, code, link } = await table(gm)
  const bolt = await newPlayer(gm, link, 'Bolt')

  // An encounter with one enemy far above the party: its first move downs whoever it hits.
  await newEncounter(gm)
  await draftEncounter(gm, 'The ambush', { ...PIKACHU, level: 60 })
  await saveEncounter(gm)

  for (const [player, name] of [[volt, 'Volt'], [bolt, 'Bolt']] as const) {
    await ask(player, code, name)
    await letIn(gm, name)
    await inSession(player)
  }

  // The party (decision 370): back from a teammate's sheet, its wheel is on the one it was left on, not on the reader's own.
  await openOption(volt, 'PARTY')
  const everyone = volt.getByRole('listbox', { name: 'Everyone in the session' })
  await expect(everyone.getByRole('option', { name: /^Volt/ })).toHaveAttribute('aria-selected', 'true')
  await settled(volt)
  // The rows are under the clear surface that scrolls: the press lands on that surface, which works out the row under it.
  await everyone.getByRole('option', { name: /^Bolt/ }).click({ force: true })
  await expect(everyone.getByRole('option', { name: /^Bolt/ })).toHaveAttribute('aria-selected', 'true')
  await volt.getByRole('button', { name: 'SHEET', exact: true }).click()
  await expect(volt.getByRole('heading', { name: 'Bolt · Profile' })).toBeVisible()
  await volt.getByRole('button', { name: 'Leave the sheet' }).click()
  await expect(everyone.getByRole('option', { name: /^Bolt/ })).toHaveAttribute('aria-selected', 'true')
  await volt.getByRole('button', { name: 'Back to the session' }).click()
  await inSession(volt)

  // The fight: both players lock, the enemy strikes Volt, and Volt goes down.
  await openEncounters(gm)
  await lookAtEncounter(gm, 'The ambush')
  await gm.getByRole('button', { name: 'LAUNCH', exact: true }).click()
  await said(gm, 'What will Pikachu do?', 30_000)
  for (const player of [volt, bolt]) await player.getByRole('button', { name: 'WAIT', exact: true }).click()
  await gm.getByRole('button', { name: 'FIGHT' }).click()
  await gm.getByRole('button', { name: /^Thunder Shock/ }).click()
  await gm.getByRole('group', { name: 'PARTY' }).getByRole('button', { name: /Volt/ }).click()
  await gm.getByRole('button', { name: 'SKIP' }).click()
  await openTools(gm, 'The ambush · Round 2')
  await expect(gm.getByText('Volt is down!')).toBeVisible()

  // The encounter ends with nothing awarded: everyone is left as the fight left them (decision 136).
  await gm.getByRole('button', { name: 'END THE ENCOUNTER' }).click()
  await gm.getByRole('button', { name: 'AWARD AND END' }).click()
  for (const player of [volt, bolt]) await readEvent(player, 'REWARDS', 'The ambush is over.')

  // Volt, down, can do nothing with its own Bag; Bolt finds it open beside its own, and takes its Potion.
  await openOption(volt, 'BAG')
  await expect(volt.getByText('Volt is down: it cannot use items, take them, or change what it holds.')).toBeVisible()
  await openOption(bolt, 'BAG')
  const voltsBag = bolt.getByRole('tab', { name: 'Volt’s Bag' })
  await voltsBag.click()
  await lookAtItem(bolt, 'Potion')
  await bolt.getByRole('button', { name: 'TAKE', exact: true }).click()
  await expect(bolt.getByText('Bolt took Potion ×1 from Volt’s Bag.')).toBeVisible()
  await expect(bolt.getByText('The bag is empty.')).toBeVisible()
  await bolt.getByRole('tab', { name: 'Your Bag' }).click()
  await expect(bolt.getByRole('option', { name: /^Potion ×2/ })).toBeVisible()

  // The game master gives Bolt a Revive; Bolt uses it on Volt, the only one it would do something for.
  await openOption(gm, 'PARTY')
  await gm.getByRole('listbox', { name: 'Everyone in the session' }).focus()
  await gm.keyboard.type('Bolt')
  await expect(gm.getByRole('option', { name: /^Bolt/, selected: true })).toBeVisible()
  await gm.getByRole('button', { name: 'GIVE OR TAKE' }).click()
  await gm.getByRole('searchbox', { name: 'Add an item' }).fill('revive')
  await gm.getByRole('button', { name: /^Revive/ }).first().click()
  await gm.getByRole('button', { name: 'CONFIRM' }).click()
  await bolt.getByRole('button', { name: 'Back to the session' }).click()
  await readEvent(bolt, 'NOTICE', 'The game master gave Bolt: Revive ×1.')
  await openOption(bolt, 'BAG')
  await lookAtItem(bolt, 'Revive')
  await bolt.getByRole('button', { name: 'USE', exact: true }).click()
  const whom = bolt.getByRole('dialog')
  await expect(whom.getByRole('button', { name: /^Bolt \(you\)/ })).toBeDisabled()
  await whom.getByRole('button', { name: /^Volt/ }).click()
  await expect(bolt.getByText('Bolt used the Revive on Volt.')).toBeVisible()
  // Volt is back on its feet: its Bag closes to Bolt, and is its own again.
  await expect(voltsBag).toBeHidden()
  await expect(volt.getByText('Volt is down: it cannot use items, take them, or change what it holds.')).toBeHidden()
})

