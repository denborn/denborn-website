import { devices, expect, test } from '@playwright/test'
import { type DraftChoice, choose, emptyDraft, toCharacter } from '../../src/features/creation/draft.ts'
import { type Invitation, decodeCreationCode } from '../../src/shared/codec/codes.ts'
import type { CharacterDocument } from '../../src/shared/schema/character.ts'
import { keep } from './characters.ts'
import { PIKACHU, draftEncounter, pack, saveEncounter } from './creating.ts'
import { openTools, said } from './fighting.ts'
import { ask, inSession, letIn, lookAtEncounter, newEncounter, openEncounters, table } from './hosting.ts'

/**
 * A Lifekeeper of the campaign the link opens, made at level 75 as the steps of creation would make it: Sacrifice is its
 * feature of that level (decision 613). Made on another device and brought to this one, as a character can be.
 */
function lifekeeper(link: string, nickname: string, id: string): CharacterDocument {
  const read = decodeCreationCode(link, pack.species)
  if (!read.ok) throw new Error('The campaign’s creation link cannot be read')
  const at75: Invitation = { ...read.value, rules: { ...read.value.rules, startingLevel: 75, classes: ['lifekeeper'] } }
  const choices: DraftChoice[] = [
    { choose: 'species', species: 'pikachu' },
    { choose: 'class', class: 'lifekeeper' },
    { choose: 'nickname', nickname },
    { choose: 'gender', gender: 'F' },
    { choose: 'nature', nature: 'jolly' },
    { choose: 'ability', ability: 'static' },
    { choose: 'move', move: 'thundershock' },
  ]
  const context = { pack, rules: at75.rules }
  const character = toCharacter(
    choices.reduce((draft, choice) => choose(draft, choice, context), emptyDraft),
    at75,
    pack,
    id,
  )
  if (!character) throw new Error('The steps of creation no longer make this Lifekeeper: update the choices above.')
  return character
}

test('a Lifekeeper asked by Sacrifice gives half its HP to bring back an ally that fell, and the fight waits for its answer (decisions 613 and 632)', async ({ page: gm }) => {
  test.setTimeout(150_000)
  // Volt, made at the campaign's level 5 on its phone; Mender, a level-75 Lifekeeper, brought to another.
  const { player: volt, code, link } = await table(gm)
  const browser = gm.context().browser()
  if (!browser) throw new Error('No browser to open the Lifekeeper’s phone in')
  const mender = await (await browser.newContext({ ...devices['Pixel 7'], locale: 'en-US' })).newPage()
  await keep(mender, lifekeeper(link, 'Mender', 'e2eLifekeeper001'))

  // An enemy far above Volt: its first move downs it.
  await newEncounter(gm)
  await draftEncounter(gm, 'The ambush', { ...PIKACHU, level: 60 })
  await saveEncounter(gm)
  for (const [player, name] of [[volt, 'Volt'], [mender, 'Mender']] as const) {
    await ask(player, code, name)
    await letIn(gm, name)
    await inSession(player)
  }

  // Both wait; the enemy strikes Volt, which falls.
  await openEncounters(gm)
  await lookAtEncounter(gm, 'The ambush')
  await gm.getByRole('button', { name: 'LAUNCH', exact: true }).click()
  await said(gm, 'What will Pikachu do?', 30_000)
  for (const player of [volt, mender]) await player.getByRole('button', { name: 'WAIT', exact: true }).click()
  await gm.getByRole('button', { name: 'FIGHT' }).click()
  await gm.getByRole('button', { name: /^Thunder Shock/ }).click()
  await gm.getByRole('group', { name: 'PARTY' }).getByRole('button', { name: /Volt/ }).click()

  // The round stops at the blow: Mender's phone asks, NO put forward; the game master can only wait.
  const question = mender.getByRole('dialog')
  await expect(question).toContainText(/Will Mender sacrifice \d+ HP to bring Volt back\?/, { timeout: 60_000 })
  await expect(gm.getByRole('dialog')).toBeHidden()
  await question.getByRole('button', { name: 'YES', exact: true }).click()
  await expect(question).toBeHidden()

  // The round goes on from there: Volt is back on its feet, with the HP Mender gave.
  await openTools(gm, 'The ambush · Round 2', 60_000)
  await expect(gm.getByText(/Mender gave \d+ HP to bring Volt back!/)).toBeVisible()
  await expect(gm.getByText('Volt is back on its feet!')).toBeVisible()
  await expect(gm.getByRole('button', { name: /Volt HP [1-9]\d*\// })).toBeVisible()
})
