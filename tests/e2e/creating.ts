/** What the browser tests share: a campaign's creation link, and the steps that make a character from it. */
import { readFileSync } from 'node:fs'
import { type Page, expect } from '@playwright/test'
import type { DataPack } from '../../src/data/types.ts'
import { sampleRules } from '../../src/domain/samples.ts'
import { type DraftChoice, choose, emptyDraft, toCharacter } from '../../src/features/creation/draft.ts'
import { encodeCreationCode } from '../../src/shared/codec/codes.ts'
import type { CharacterDocument } from '../../src/shared/schema/character.ts'
import { openHome } from './home.ts'

// The game data the build made: the link below is written with it, as a game master's app would.
export const pack = JSON.parse(readFileSync(new URL('../../src/data/generated/pack.json', import.meta.url), 'utf8')) as DataPack

/** The campaign "Night Shift", whose characters start at level 5. */
export const invitation = { campaign: { id: 'e2eCampaign00001', name: 'Night Shift' }, dataPackVersion: pack.version, rules: { ...sampleRules(pack, 4), startingLevel: 5 } }

/** The creation code of that campaign. */
export const code = encodeCreationCode(invitation, pack.species)

/**
 * A Pikachu of that campaign as the steps of creation would make it, without
 * going through them: for a character that comes from another device.
 */
export function pikachu(nickname: string, id: string): CharacterDocument {
  const context = { pack, rules: invitation.rules }
  const choices: DraftChoice[] = [
    { choose: 'species', species: 'pikachu' },
    { choose: 'class', class: 'lifekeeper' },
    { choose: 'nickname', nickname },
    { choose: 'gender', gender: 'F' },
    { choose: 'nature', nature: 'jolly' },
    { choose: 'ability', ability: 'static' },
    // The roleplay points start at 5 and may wait (decisions 302 and 307): none is placed here.
    { choose: 'move', move: 'thundershock' },
  ]
  const character = toCharacter(choices.reduce((draft, choice) => choose(draft, choice, context), emptyDraft), invitation, pack, id)
  if (!character) throw new Error('The steps of creation no longer make this character: update the choices above.')
  return character
}

/** The step of creation the bar across the bottom screen shows as the one being done. */
export async function expectStep(page: Page, name: string): Promise<void> {
  await expect(page.getByRole('navigation', { name: 'Steps of creation' }).getByRole('button', { name, exact: true })).toHaveAttribute('aria-current', 'step')
}

/**
 * On the Class step: takes a class and goes on. The one named is brought to the middle of the wheel by typing its name
 * there; with none named, the one the wheel opened on is taken: the class already taken, else the first open to the Pokémon.
 */
export async function takeClass(page: Page, name?: string): Promise<void> {
  const next = page.getByRole('button', { name: 'NEXT', exact: true })
  await expectStep(page, 'Class')
  if (name !== undefined) {
    await page.getByRole('listbox', { name: 'Classes' }).focus()
    await page.keyboard.type(name)
    await expect(page.getByRole('option', { name, exact: true, selected: true })).toBeVisible()
  }
  await page.getByRole('button', { name: 'SELECT', exact: true }).click()
  await expect(next).toBeEnabled()
  await next.click()
}

/** On the identity step: the 265 roleplay points, 45 in strength and 44 in each other attribute, typed in its box. They start at 5 (decisions 302 and 307). */
export async function placeAttributes(page: Page): Promise<void> {
  for (const name of ['Strength', 'Dexterity', 'Endurance', 'Intelligence', 'Perception', 'Charisma']) {
    await page.getByRole('spinbutton', { name: new RegExp(`\\(${name}\\)`) }).fill(name === 'Strength' ? '45' : '44')
  }
  await expect(page.getByRole('status', { name: 'All 265 points are placed.' })).toBeVisible()
}

/**
 * Goes through the steps of creation that come after the campaign's with the
 * fewest choices that make a character, taking the class named, or none
 * where the campaign has no class on. What comes over a screen is a dialog;
 * a wheel is a list of options, the one in its middle the one selected.
 */
export async function createPikachu(page: Page, nickname: string, itsClass: string | null = 'Lifekeeper'): Promise<void> {
  const next = page.getByRole('button', { name: 'NEXT', exact: true })
  const tray = page.getByRole('dialog')

  // The Pokémon: found by its name, then gone on with.
  await expectStep(page, 'Pokémon')
  await page.getByRole('button', { name: 'SEARCH', exact: true }).click()
  await tray.getByRole('searchbox').fill('pika')
  await tray.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(page.getByRole('option', { name: 'Pikachu', selected: true })).toBeVisible()
  await next.click()

  // Its class. Where no class is on there is none to take.
  if (itsClass !== null) await takeClass(page, itsClass)
  else {
    await expectStep(page, 'Class')
    await next.click()
  }

  // Who it is: its name, its sex, its roleplay attributes.
  await expectStep(page, 'Identity')
  await expect(next).toBeDisabled()
  await page.getByRole('textbox', { name: 'Nickname' }).fill(nickname)
  await page.getByRole('button', { name: 'Female', exact: true }).click()
  await placeAttributes(page)
  await next.click()

  // How it fights: its Ability, the first chosen until another is (decision 304).
  await expectStep(page, 'Combat')
  await page.getByRole('group', { name: 'Ability' }).getByRole('button', { name: 'Static', exact: true }).click()
  await next.click()

  // Its nature, over its TV (decision 306).
  await expectStep(page, 'Training Value')
  await expect(next).toBeDisabled()
  await page.getByRole('group', { name: 'Raises' }).getByRole('button', { name: 'SPE (Speed)', exact: true }).click()
  await page.getByRole('group', { name: 'Lowers' }).getByRole('button', { name: 'SPA (Special Attack)', exact: true }).click()
  // The nature is said for whoever does not see the top screen, where it is written (decision 303).
  await expect(page.getByRole('status').filter({ hasText: 'Jolly: raises Speed, lowers Special Attack' })).toBeAttached()
  await next.click()

  // Its moves: the first place, filled from the list by typing the move's name on the wheel.
  await expectStep(page, 'Moves')
  await expect(next).toBeDisabled()
  await page.getByRole('button', { name: 'Move 1: empty' }).click()
  await tray.getByRole('listbox', { name: 'Moves' }).focus()
  await page.keyboard.type('thunder s')
  await expect(tray.getByRole('option', { name: 'Thunder Shock', selected: true })).toBeVisible()
  await tray.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Move 1: Thunder Shock' })).toBeVisible()
  await next.click()

  await expectStep(page, 'A last look')
  await page.getByRole('button', { name: 'CREATE', exact: true }).click()
}

/** From the home, makes a campaign with the fewest choices that let it be finished, and opens its sheet. */
export async function setCampaign(page: Page, name: string): Promise<void> {
  await openHome(page)
  await page.getByRole('button', { name: /CAMPAIGNS/ }).click()
  await page.getByRole('button', { name: 'NEW', exact: true }).click()
  await saveNewCampaign(page, name)
  await openCampaign(page, name)
}

/** On the campaigns' carousel: opens the sheet of the campaign shown, which has an address of its own. */
export async function openCampaign(page: Page, name: string): Promise<void> {
  await page.getByRole('group', { name: 'Campaigns' }).getByRole('button', { name: new RegExp(`^${name}`) }).click()
  await expect(page).toHaveURL(/\/campaigns\/[A-Za-z0-9_-]{16}$/)
  await expect(page.getByRole('button', { name: 'HOST A SESSION', exact: true })).toBeVisible()
}

/** On a campaign's sheet: its creation link, read on its last tab; back on its first tab after. */
export async function creationLink(page: Page): Promise<string> {
  await page.getByRole('tab', { name: 'Creation link' }).click()
  const link = await page.getByRole('textbox', { name: 'Creation link' }).inputValue()
  await page.getByRole('tab', { name: 'Session' }).click()
  await expect(page.getByRole('button', { name: 'COPY THE LINK', exact: true })).toBeVisible()
  return link
}

/**
 * On a new campaign's page: names it, which is all it needs (decision 576), turns every class off and gives everyone a
 * Potion, so that its characters have no class and start with that Potion and nothing else, and finishes it.
 */
export async function saveNewCampaign(page: Page, name: string): Promise<void> {
  const finish = page.getByRole('button', { name: 'FINISH', exact: true })
  const tray = page.getByRole('dialog')
  // Everything but the name has a value already: only the name is missing.
  await expect(finish).toBeDisabled()
  await page.getByRole('textbox', { name: 'Name' }).fill(name)
  await expect(finish).toBeEnabled()

  await page.getByRole('tab', { name: 'Character' }).click()
  await page.getByRole('button', { name: /^Classes/ }).click()
  await tray.getByRole('button', { name: /^NONE/ }).click()
  await tray.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(page.getByRole('button', { name: /^Classes/ })).toContainText('None')

  // The Potion, brought to the middle of the objects' wheel by typing its name there, then counted up once.
  await page.getByRole('tab', { name: 'Objects' }).click()
  await page.getByRole('listbox', { name: 'Objects' }).focus()
  await page.keyboard.type('potion')
  await expect(page.getByRole('option', { name: /^Potion/, selected: true })).toBeVisible()
  await page.getByRole('button', { name: 'One Potion more' }).click()
  await expect(page.getByRole('status').filter({ hasText: '1 object' })).toBeVisible()

  await finish.click()
}

/** The step of an enemy's making the bar across the bottom screen shows as the one being done. */
export async function expectEnemyStep(page: Page, name: string): Promise<void> {
  await expect(page.getByRole('navigation', { name: 'Steps of the enemy' }).getByRole('button', { name, exact: true })).toHaveAttribute('aria-current', 'step')
}

/** What an enemy is made of, in the order of its steps. */
export interface EnemyChoices {
  /** What is typed to find its Pokémon, and the name its row then has. */
  search: string
  species: string
  /** Its sex, where its species has both. */
  sex?: 'Female' | 'Male'
  /** Its level, where it is not the level characters start at. */
  level?: number
  ability: string
  /** Its moves: what is typed on the wheel to find each, and its name. */
  moves: readonly { typed: string; name: string }[]
  /** What is set on its last step, before DONE. */
  fight?: (page: Page) => Promise<void>
}

/** A Pikachu with the fewest choices an enemy needs. */
export const PIKACHU: EnemyChoices = { search: 'pika', species: 'Pikachu', sex: 'Female', ability: 'Static', moves: [{ typed: 'thunder s', name: 'Thunder Shock' }] }

/**
 * On an encounter's line: adds an enemy through the steps of a character's creation (decision 582), and ends back on the
 * line, nothing saved yet. Its nature is Jolly.
 */
export async function addEnemy(page: Page, enemy: EnemyChoices = PIKACHU): Promise<void> {
  const next = page.getByRole('button', { name: 'NEXT', exact: true })
  const tray = page.getByRole('dialog')
  // The green row, last on the line's wheel, makes a new enemy.
  await page.getByRole('listbox', { name: 'Pokémon' }).focus()
  await page.keyboard.press('End')
  await expect(page.getByRole('option', { name: 'New enemy', selected: true })).toBeVisible()
  await page.getByRole('button', { name: 'NEW', exact: true }).click()

  // Its Pokémon comes first: the other steps open once it is chosen.
  await expectEnemyStep(page, 'Pokémon')
  await page.getByRole('button', { name: 'SEARCH', exact: true }).click()
  await tray.getByRole('searchbox').fill(enemy.search)
  await tray.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(page.getByRole('option', { name: enemy.species, selected: true })).toBeVisible()
  await next.click()

  await expectEnemyStep(page, 'Identity')
  if (enemy.sex) await page.getByRole('button', { name: enemy.sex, exact: true }).click()
  if (enemy.level !== undefined) await page.getByRole('spinbutton', { name: /Level/ }).fill(String(enemy.level))
  await next.click()

  await expectEnemyStep(page, 'Combat')
  await page.getByRole('group', { name: 'Ability' }).getByRole('button', { name: enemy.ability, exact: true }).click()
  await next.click()

  await expectEnemyStep(page, 'Training Value')
  await page.getByRole('group', { name: 'Raises' }).getByRole('button', { name: 'SPE (Speed)', exact: true }).click()
  await page.getByRole('group', { name: 'Lowers' }).getByRole('button', { name: 'SPA (Special Attack)', exact: true }).click()
  await next.click()

  await expectEnemyStep(page, 'Moves')
  for (const [at, move] of enemy.moves.entries()) {
    await page.getByRole('button', { name: `Move ${at + 1}: empty` }).click()
    await tray.getByRole('listbox', { name: 'Moves' }).focus()
    await page.keyboard.type(move.typed)
    await expect(tray.getByRole('option', { name: move.name, selected: true })).toBeVisible()
    await tray.getByRole('button', { name: 'OK', exact: true }).click()
    await expect(page.getByRole('button', { name: `Move ${at + 1}: ${move.name}` })).toBeVisible()
    // The tray gone before the next place opens it again: one caught on its way out keeps what was typed for the last.
    await expect(tray).toBeHidden()
  }
  await next.click()

  await expectEnemyStep(page, 'In a fight')
  await enemy.fight?.(page)
  await page.getByRole('button', { name: 'DONE', exact: true }).click()
  await expect(page.getByRole('tab', { name: 'Pokémon', selected: true })).toBeVisible()
}

/**
 * On the page of a new encounter: names it and gives it one enemy, a Pikachu unless another is given, with the fewest
 * choices that let the encounter be saved. Ends on its line, nothing saved yet.
 */
export async function draftEncounter(page: Page, name: string, enemy: EnemyChoices = PIKACHU): Promise<void> {
  await page.getByRole('textbox', { name: 'Name' }).fill(name)
  await page.getByRole('tab', { name: 'Pokémon' }).click()
  await addEnemy(page, enemy)
}

/** On an encounter's page: keeps it, which goes back where it was opened from. */
export async function saveEncounter(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'SAVE', exact: true }).click()
  await expect(page.getByRole('tab', { name: 'Their Bag' })).toBeHidden()
}
