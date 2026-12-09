import { describe, expect, it } from 'vitest'
import { testPack, testRules } from '../../domain/test-pack'
import { CAMPAIGN_SCHEMA_VERSION, type CampaignDocument } from '../../shared/schema/campaign'
import { DEFAULT_LOOK } from '../../shared/schema/look'
import type { Encounter } from '../../shared/schema/encounter'
import { type CreationDraft, choose, emptyDraft } from '../creation/draft'
import { changedEnemy, draftOfEncounter, draftOfEnemy, encounterAfter, type EncounterDraft, encounterOf, encounterState, ENEMY_STEPS, enemyContext, type EnemyDraft, enemyOf, enemyState, enemyStepStates, hasChanges, moved, NEW_ENCOUNTER, newEncounter, newEnemy, withEncounter, withoutEncounter } from './encounter-draft'

const rules = testRules()

/** A golem with everything chosen. */
const golemBuild: CreationDraft = { ...emptyDraft, species: 'stonegolem', gender: 'N', nature: 'bold', ability: 'sturdy', moves: ['tackle'] }
const golem = (id: string, changes: Partial<EnemyDraft> = {}): EnemyDraft => ({ ...newEnemy(id, rules), build: golemBuild, ...changes })
const draft = (changes: Partial<EncounterDraft> = {}): EncounterDraft => ({ ...NEW_ENCOUNTER, name: 'The quarry', enemies: [golem('enemy-0001')], ...changes })

describe('an enemy being built', () => {
  it('starts at the level characters start at, a minion that faints, with the rest to choose', () => {
    const added = newEnemy('enemy-0001', testRules({ startingLevel: 12 }))
    expect(added).toMatchObject({ level: 12, class: 'minion', agony: false })
    expect(enemyState(added, rules, testPack)).toEqual({ gaps: ['species', 'gender', 'nature', 'ability', 'moves'], problems: [] })
    expect(enemyOf(added, rules)).toBeUndefined()
  })

  it('needs no nature where every Pokémon is neutral, and keeps none', () => {
    const neutral = testRules({ natures: 'neutral' })
    expect(enemyState(golem('enemy-0001'), neutral, testPack).gaps).toEqual([])
    expect(enemyOf(golem('enemy-0001'), neutral)).not.toHaveProperty('nature')
  })

  it('may be of any species of the game data, at its own level, whatever the campaign lets players create', () => {
    const context = enemyContext(testRules({ species: ['sparkmouse'], startingLevel: 5 }), testPack, 40)
    expect(context.rules.species).toEqual(['sparkmouse', 'stonegolem'])
    // At level 40 the mouse may know the move it learns at 40; at 5 it could not.
    const mouse = choose(emptyDraft, { choose: 'species', species: 'sparkmouse' }, context)
    expect(choose(mouse, { choose: 'move', move: 'megabolt' }, context).moves).toEqual(['megabolt'])
  })

  it('goes by its species’ name when no name was typed, and keeps a typed one tidy', () => {
    expect(enemyOf(golem('enemy-0001'), rules)).not.toHaveProperty('nickname')
    expect(enemyOf(golem('enemy-0001', { build: { ...golemBuild, nickname: '  Old   Stone ' } }), rules)?.nickname).toBe('Old Stone')
  })

  it('keeps the PP Ups its moves were given, and loses those of a move it no longer knows (decision 3)', () => {
    const two = changedEnemy(golem('enemy-0001'), { build: { ...golemBuild, moves: ['tackle', 'megabolt'] }, ppUps: { tackle: 2, megabolt: 3 } })
    expect(enemyOf(two, rules)?.moves).toEqual([{ id: 'tackle', ppUps: 2 }, { id: 'megabolt', ppUps: 3 }])
    // Saved and opened again, it is the same enemy.
    const saved = enemyOf(two, rules)
    expect(saved && draftOfEnemy(saved)).toEqual(two)
    const one = changedEnemy(two, { build: { ...two.build, moves: ['megabolt'] } })
    expect(one.ppUps).toEqual({ megabolt: 3 })
    // Knowing the move again does not bring its PP Ups back, and a move given none is not written down.
    expect(changedEnemy(one, { build: { ...one.build, moves: ['megabolt', 'tackle'] } }).ppUps).toEqual({ megabolt: 3 })
    expect(changedEnemy(one, { ppUps: { megabolt: 0 } }).ppUps).toEqual({})
  })

  it('says what its build breaks once its level was lowered under what it spent', () => {
    const spent = golem('enemy-0001', { level: 5, build: { ...golemBuild, ivs: { hp: 20, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } } })
    expect(enemyState(spent, rules, testPack).problems).toEqual([{ kind: 'training', problem: { kind: 'over-budget', by: 5 } }])
  })
})

describe('an encounter being prepared', () => {
  it('needs a name and at least one enemy, each with nothing left to choose', () => {
    expect(encounterState(NEW_ENCOUNTER, rules, testPack)).toMatchObject({ gaps: ['name', 'enemies'], ready: false })
    expect(encounterState(draft({ enemies: [golem('enemy-0001'), newEnemy('enemy-0002', rules)] }), rules, testPack)).toMatchObject({ gaps: [], ready: false })
    expect(encounterState(draft(), rules, testPack)).toMatchObject({ gaps: [], problems: [], ready: true })
  })

  it('is not ready while its Bag holds what does nothing from a Bag', () => {
    const state = encounterState(draft({ bag: [{ item: 'rope', quantity: 1 }] }), rules, testPack)
    expect(state).toMatchObject({ ready: false, problems: [{ kind: 'not-a-bag-item', item: 'rope' }] })
  })

  it('keeps its enemies in the order they stand, and moves one a place at a time', () => {
    const line = [golem('enemy-0001'), golem('enemy-0002'), golem('enemy-0003')]
    const ids = (enemies: readonly EnemyDraft[]): string[] => enemies.map((enemy) => enemy.id)
    expect(ids(moved(line, 'enemy-0001', 1))).toEqual(['enemy-0002', 'enemy-0001', 'enemy-0003'])
    expect(ids(moved(line, 'enemy-0003', -1))).toEqual(['enemy-0001', 'enemy-0003', 'enemy-0002'])
    // Already at that end: nothing moves.
    expect(ids(moved(line, 'enemy-0001', -1))).toEqual(ids(line))
    expect(encounterOf(draft({ enemies: moved(line, 'enemy-0001', 1) }), 'encounter-0001', rules)?.enemies.map((enemy) => enemy.id)).toEqual(['enemy-0002', 'enemy-0001', 'enemy-0003'])
  })

  it('reads back from its saved form as it was', () => {
    const elder = golem('enemy-0001', { level: 30, class: 'boss', agony: true, build: { ...golemBuild, nickname: 'Old Stone', heldItem: 'berry' } })
    const saved = encounterOf(draft({ enemies: [elder], bag: [{ item: 'potion', quantity: 2 }] }), 'encounter-0001', rules)
    expect(saved).toBeDefined()
    if (saved) expect(encounterOf(draftOfEncounter(saved), 'encounter-0001', rules)).toEqual(saved)
  })

  it('keeps where it is fought, and gives one saved before there were scenes the scene of a new one (decision 246)', () => {
    const scene = { background: 'river' } as const
    const made = encounterOf(draft({ scene }), 'encounter-0001', rules)
    expect(made?.scene).toEqual(scene)
    if (!made) return

    // The same encounter, as it was saved before there were scenes.
    const old: Encounter = { id: made.id, name: made.name, enemies: made.enemies, bag: made.bag }
    expect(draftOfEncounter(old).scene).toEqual(NEW_ENCOUNTER.scene)
    // Opened and left alone it holds no change: it is not rewritten for its scene.
    expect(hasChanges(draftOfEncounter(old), old)).toBe(false)
    expect(hasChanges({ ...draftOfEncounter(old), scene }, old)).toBe(true)
  })

  it('knows changes not saved yet, against one not begun and against the one kept', () => {
    expect(hasChanges(NEW_ENCOUNTER, undefined)).toBe(false)
    expect(hasChanges(draft(), undefined)).toBe(true)
    const kept = encounterOf(draft(), 'encounter-0001', rules)
    expect(kept && hasChanges(draftOfEncounter(kept), kept)).toBe(false)
    expect(kept && hasChanges({ ...draftOfEncounter(kept), name: 'The pit' }, kept)).toBe(true)
  })
})

describe('a campaign’s encounters', () => {
  const campaign: CampaignDocument = { kind: 'denborn.campaign', schemaVersion: CAMPAIGN_SCHEMA_VERSION, id: 'campaign-0001', revision: 3, dataPackVersion: 'test-pack', name: 'Test', look: DEFAULT_LOOK, rulesHistory: [rules], characters: [], encounters: [] }
  const made = (id: string, name: string) => {
    const encounter = encounterOf(draft({ name }), id, rules)
    if (!encounter) throw new Error('The draft should make an encounter')
    return encounter
  }

  it('gain one, keep its place when it is saved again, and lose one, each a change of the campaign and none of its rules', () => {
    const two = withEncounter(withEncounter(campaign, made('encounter-0001', 'The quarry')), made('encounter-0002', 'The pit'))
    expect(two.encounters.map((encounter) => encounter.name)).toEqual(['The quarry', 'The pit'])
    const renamed = withEncounter(two, made('encounter-0001', 'The old quarry'))
    expect(renamed.encounters.map((encounter) => encounter.name)).toEqual(['The old quarry', 'The pit'])
    expect(withoutEncounter(renamed, 'encounter-0001').encounters.map((encounter) => encounter.name)).toEqual(['The pit'])
    expect(renamed).toMatchObject({ revision: 6, rulesHistory: [{ version: 1 }] })
  })
})

describe('an encounter as the game master changes it, one thing at a time', () => {
  const after = (from: EncounterDraft, ...actions: Parameters<typeof encounterAfter>[1][]): EncounterDraft => actions.reduce((was, action) => encounterAfter(was, action, rules, testPack), from)

  it('starts in the place its campaign shows, at the hour a new one is fought at', () => {
    expect(newEncounter('desert')).toEqual({ ...NEW_ENCOUNTER, scene: { ...NEW_ENCOUNTER.scene, background: 'desert' } })
  })

  it('holds nothing to keep while it is as it began, in its campaign’s place', () => {
    const begun = newEncounter('desert')
    expect(hasChanges(begun, undefined, begun)).toBe(false)
    expect(hasChanges({ ...begun, name: '  ' }, undefined, begun)).toBe(false)
    expect(hasChanges({ ...begun, name: 'The dunes' }, undefined, begun)).toBe(true)
  })

  it('takes a name, a scene and a Bag', () => {
    const changed = after(NEW_ENCOUNTER, { do: 'name', name: 'The ford' }, { do: 'scene', scene: { background: 'river', hour: 21 } }, { do: 'bag', bag: [{ item: 'potion', quantity: 2 }] })
    expect(changed).toMatchObject({ name: 'The ford', scene: { background: 'river', hour: 21 }, bag: [{ item: 'potion', quantity: 2 }] })
  })

  it('adds an enemy at the end of the line, as a new one is, and never a seventh', () => {
    const one = after(NEW_ENCOUNTER, { do: 'add', id: 'enemy-0001' })
    expect(one.enemies).toEqual([newEnemy('enemy-0001', rules)])
    const full = after(one, ...['2', '3', '4', '5', '6', '7'].map((n) => ({ do: 'add' as const, id: `enemy-000${n}` })))
    expect(full.enemies.map((enemy) => enemy.id)).toEqual(['enemy-0001', 'enemy-0002', 'enemy-0003', 'enemy-0004', 'enemy-0005', 'enemy-0006'])
  })

  it('removes one and moves one along the line', () => {
    const three = draft({ enemies: [golem('enemy-0001'), golem('enemy-0002'), golem('enemy-0003')] })
    expect(after(three, { do: 'remove', id: 'enemy-0002' }).enemies.map((enemy) => enemy.id)).toEqual(['enemy-0001', 'enemy-0003'])
    expect(after(three, { do: 'move', id: 'enemy-0003', by: -1 }).enemies.map((enemy) => enemy.id)).toEqual(['enemy-0001', 'enemy-0003', 'enemy-0002'])
  })

  it('makes two choices of an enemy’s build one after the other, the second on what the first left', () => {
    const one = after(NEW_ENCOUNTER, { do: 'add', id: 'enemy-0001' })
    const built = after(one, { do: 'build', id: 'enemy-0001', choice: { choose: 'species', species: 'stonegolem' } }, { do: 'build', id: 'enemy-0001', choice: { choose: 'move', move: 'tackle' } })
    expect(built.enemies[0]?.build).toMatchObject({ species: 'stonegolem', moves: ['tackle'] })
  })

  it('builds an enemy under the rules read at its own level', () => {
    const mouse = after(NEW_ENCOUNTER, { do: 'add', id: 'enemy-0001' }, { do: 'build', id: 'enemy-0001', choice: { choose: 'species', species: 'sparkmouse' } })
    // At the level characters start at, it cannot know the move it learns at 40; raised to 40, it can.
    expect(after(mouse, { do: 'build', id: 'enemy-0001', choice: { choose: 'move', move: 'megabolt' } }).enemies[0]?.build.moves).toEqual([])
    const raised = after(mouse, { do: 'enemy', id: 'enemy-0001', changes: { level: 40 } }, { do: 'build', id: 'enemy-0001', choice: { choose: 'move', move: 'megabolt' } })
    expect(raised.enemies[0]?.build.moves).toEqual(['megabolt'])
  })

  it('gives an enemy any item to hold, whatever a character of the campaign receives, or nothing', () => {
    const holding = after(draft(), { do: 'hold', id: 'enemy-0001', item: 'berry' })
    expect(holding.enemies[0]?.build.heldItem).toBe('berry')
    expect(after(holding, { do: 'hold', id: 'enemy-0001', item: undefined }).enemies[0]?.build).not.toHaveProperty('heldItem')
  })

  it('changes nothing for an enemy that is not on the line', () => {
    const one = draft()
    expect(after(one, { do: 'enemy', id: 'nobody', changes: { level: 99 } }, { do: 'remove', id: 'nobody' }, { do: 'build', id: 'nobody', choice: { choose: 'nickname', nickname: 'X' } })).toEqual(one)
  })
})

describe('the steps an enemy is made through', () => {
  it('are a character’s, then what only an enemy has', () => {
    expect(ENEMY_STEPS).toEqual(['species', 'identity', 'combat', 'training', 'moves', 'fight'])
  })

  it('open once its species is chosen, the species’ own always', () => {
    const states = enemyStepStates(newEnemy('enemy-0001', rules), rules, testPack)
    expect(ENEMY_STEPS.filter((step) => states[step].open)).toEqual(['species'])
    expect(ENEMY_STEPS.filter((step) => states[step].done)).toEqual([])
    const chosen = enemyStepStates({ ...newEnemy('enemy-0001', rules), build: { ...emptyDraft, species: 'stonegolem' } }, rules, testPack)
    expect(ENEMY_STEPS.every((step) => chosen[step].open)).toBe(true)
  })

  it('are each done once the enemy has what the step gives it', () => {
    const states = enemyStepStates(golem('enemy-0001'), rules, testPack)
    expect(ENEMY_STEPS.filter((step) => !states[step].done)).toEqual([])
    // A species alone: its name may stay empty, but its gender, its Ability, its nature and its moves are still to choose.
    const bare = enemyStepStates({ ...newEnemy('enemy-0001', rules), build: { ...emptyDraft, species: 'stonegolem' } }, rules, testPack)
    expect(ENEMY_STEPS.filter((step) => bare[step].done)).toEqual(['species', 'fight'])
  })

  it('say a step is not done once the enemy’s level was lowered under what it spent', () => {
    const spent = golem('enemy-0001', { level: 5, build: { ...golemBuild, ivs: { hp: 20, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } } })
    expect(enemyStepStates(spent, rules, testPack).training.done).toBe(false)
  })
})
