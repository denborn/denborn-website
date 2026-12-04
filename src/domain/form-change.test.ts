import { describe, expect, it } from 'vitest'
import { expForLevel } from '../game-rules/exp'
import type { CharacterDocument } from '../shared/schema/character'
import { maxHpOf } from './character-check'
import { type FormChangeContext, type FormChoice, formChangeOffers, formChanged, movesOnChange } from './form-change'
import { formsPack } from './forms-pack'
import { movesOpenTo } from './rest'
import { newcomer, testRules } from './test-pack'

const rules = testRules({ species: ['sparkmouse', 'stonegolem'] })
const alone: FormChangeContext = { teammates: [], rules }
const withGolem: FormChangeContext = { teammates: [{ species: 'stonegolem', gender: 'N' }], rules }
const slot = (id: string) => ({ id, ppUps: 0, pp: formsPack.moves[id]?.pp ?? 0 })
/** The made-up mouse, at level 5, knowing Tackle and One Chance, at full HP. */
const mouse = (changes: Partial<CharacterDocument> = {}): CharacterDocument => {
  const made = newcomer({ level: 5, exp: expForLevel(5), moves: [slot('tackle'), slot('onechance')], ...changes })
  return { ...made, hp: changes.hp ?? maxHpOf(made, formsPack) ?? 0 }
}
const change = (character: CharacterDocument, choice: FormChoice, context: FormChangeContext = alone) => formChanged(character, choice, formsPack, context)
const changed = (character: CharacterDocument, choice: FormChoice, context?: FormChangeContext): CharacterDocument => {
  const result = change(character, choice, context)
  if (!result.ok) throw new Error(`Refused: ${result.problem}`)
  return result.character
}

describe('the forms a character may be changed into', () => {
  it('are those changed from its species, a fusion saying which partner it lacks (decision 393)', () => {
    expect(formChangeOffers(mouse(), formsPack, alone)).toEqual([{ form: 'sparkmousewash' }, { form: 'sparkmousefused', partnersMissing: ['stonegolem'] }])
    expect(formChangeOffers(mouse(), formsPack, withGolem)).toEqual([{ form: 'sparkmousewash' }, { form: 'sparkmousefused' }])
  })

  it('are, once in one, its own and the others; a fused one goes back whoever has left (decision 435)', () => {
    expect(formChangeOffers(mouse({ form: 'sparkmousewash' }), formsPack, withGolem)).toEqual([{ form: undefined }, { form: 'sparkmousefused' }])
    expect(formChangeOffers(mouse({ form: 'sparkmousefused' }), formsPack, alone)).toEqual([{ form: undefined }, { form: 'sparkmousewash' }])
  })

  it('are none for a form for life nothing is changed from, nor for the dead', () => {
    expect(formChangeOffers(mouse({ form: 'sparkmousenorth' }), formsPack, alone)).toEqual([])
    expect(formChangeOffers(mouse({ hp: 0, condition: { state: 'dead' } }), formsPack, alone)).toEqual([])
  })
})

describe('a form changed (decisions 391, 422, 431 and 434)', () => {
  it('forgets at once what it cannot know as it becomes, and is offered what the change teaches', () => {
    expect(movesOnChange(mouse(), 'sparkmousewash', formsPack, rules)).toEqual({ forgotten: ['onechance'], offered: ['megabolt'] })
    // Back, it forgets what the change taught, which it cannot know at its level, and is taught what going back teaches.
    expect(movesOnChange(mouse({ form: 'sparkmousewash', moves: [slot('tackle'), slot('megabolt')] }), undefined, formsPack, rules)).toEqual({ forgotten: ['megabolt'], offered: ['onechance'] })
  })

  it('takes the move taught into a free place, or in the place of one the player picks, with its full PP', () => {
    expect(changed(mouse(), { to: 'sparkmousewash', learn: [{ move: 'megabolt' }] }).moves).toEqual([slot('tackle'), slot('megabolt')])
    expect(changed(mouse(), { to: 'sparkmousewash', learn: [{ move: 'megabolt', replacing: 'tackle' }] }).moves).toEqual([slot('megabolt')])
    // Or none: the player need not take it.
    expect(changed(mouse(), { to: 'sparkmousewash' })).toMatchObject({ form: 'sparkmousewash', moves: [slot('tackle')] })
  })

  it('refuses a move it is not taught, a place that is not there, and a change that leaves it no move', () => {
    expect(change(mouse(), { to: 'sparkmousewash', learn: [{ move: 'spark' }] })).toEqual({ ok: false, problem: 'move-not-offered' })
    expect(change(mouse(), { to: 'sparkmousewash', learn: [{ move: 'megabolt', replacing: 'onechance' }] })).toEqual({ ok: false, problem: 'no-such-place' })
    // Six moves the fused form can all know: no place is free for what its change teaches.
    const six = mouse({ level: 40, exp: expForLevel(40), moves: ['tackle', 'spark', 'megabolt', 'onechance', 'tmwave', 'eggkick'].map(slot) })
    const open = { ...withGolem, rules: testRules({ moveAccess: 'level-up-tm-tutor-egg' }) }
    expect(change(six, { to: 'sparkmousefused', learn: [{ move: 'kept' }] }, open)).toEqual({ ok: false, problem: 'no-such-place' })
    expect(changed(six, { to: 'sparkmousefused', learn: [{ move: 'kept', replacing: 'spark' }] }, open).moves.map((one) => one.id)).toEqual(['tackle', 'kept', 'megabolt', 'onechance', 'tmwave', 'eggkick'])
    const onlyOne = mouse({ moves: [slot('onechance')] })
    expect(change(onlyOne, { to: 'sparkmousewash' })).toEqual({ ok: false, problem: 'no-move-left' })
    expect(changed(onlyOne, { to: 'sparkmousewash', learn: [{ move: 'megabolt' }] }).moves).toEqual([slot('megabolt')])
  })

  it('takes each move taught once, and replaces a move it keeps once', () => {
    expect(change(mouse(), { to: 'sparkmousewash', learn: [{ move: 'megabolt' }, { move: 'megabolt' }] })).toEqual({ ok: false, problem: 'move-not-offered' })
    const taughtTwo = formsPack.forms.sparkmousewash
    if (taughtTwo?.kind !== 'change') throw new Error('The forms pack lost its Wash Sparkmouse')
    const pack = { ...formsPack, forms: { ...formsPack.forms, sparkmousewash: { ...taughtTwo, taught: ['megabolt', 'kept'] } } }
    const two = (learn: FormChoice['learn']) => formChanged(mouse(), { to: 'sparkmousewash', learn }, pack, alone)
    expect(two([{ move: 'megabolt', replacing: 'tackle' }, { move: 'kept', replacing: 'tackle' }])).toEqual({ ok: false, problem: 'no-such-place' })
    expect(two([{ move: 'megabolt', replacing: 'tackle' }, { move: 'kept' }])).toMatchObject({ ok: true, character: { moves: [slot('megabolt'), slot('kept')] } })
  })

  it('keeps a move the change taught open to it at a rest, whatever its level', () => {
    const washed = changed(mouse(), { to: 'sparkmousewash', learn: [{ move: 'megabolt' }] })
    expect(movesOpenTo(washed, rules, formsPack)).toContain('megabolt')
    expect(movesOpenTo(mouse(), rules, formsPack)).not.toContain('megabolt')
  })

  it('keeps its Ability at its place in the new form\'s list, there and back (decision 431)', () => {
    const fused = changed(mouse({ ability: 'zap' }), { to: 'sparkmousefused', learn: [{ move: 'kept' }] }, withGolem)
    expect(fused.ability).toBe('sturdy')
    expect(changed(fused, { to: undefined }).ability).toBe('zap')
    expect(changed(mouse({ ability: 'hiddenzap' }), { to: 'sparkmousefused' }, withGolem).ability).toBe('zap')
  })

  it('keeps the damage taken, never below 1 for one standing, and leaves a downed one at 0 (decision 422)', () => {
    const hurt = mouse()
    const most = maxHpOf(hurt, formsPack) ?? 0
    const washed = changed({ ...hurt, hp: most - 3 }, { to: 'sparkmousewash' })
    expect(washed.hp).toBe((maxHpOf(washed, formsPack) ?? 0) - 3)
    const back = changed({ ...washed, hp: 1 }, { to: undefined })
    expect(back.hp).toBe(1)
    expect(changed({ ...hurt, hp: 0, condition: { state: 'downed', stacks: 1 } }, { to: 'sparkmousewash' }).hp).toBe(0)
  })

  it('is refused for the dead, into what it cannot be changed into, and into a fusion with no partner (decision 393)', () => {
    expect(change(mouse({ hp: 0, condition: { state: 'dead' } }), { to: 'sparkmousewash' })).toEqual({ ok: false, problem: 'dead' })
    expect(change(mouse(), { to: 'sparkmousenorth' })).toEqual({ ok: false, problem: 'no-such-form' })
    expect(change(mouse(), { to: undefined })).toEqual({ ok: false, problem: 'no-such-form' })
    expect(change(mouse(), { to: 'sparkmousefused' })).toEqual({ ok: false, problem: 'partner-missing' })
  })

  it('counts as a revision of the sheet', () => {
    expect(changed(mouse(), { to: 'sparkmousewash' }).revision).toBe(1)
  })
})
