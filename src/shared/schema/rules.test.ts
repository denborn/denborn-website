import { describe, expect, it } from 'vitest'
import { CLASS_IDS } from '../../game-rules/classes'
import { ROLES_BEFORE, classesAfterRoles, rulesUpToDate } from './rules'

/** The roles that became classes, those that wait, and the classes that never were roles. */
const kept = ROLES_BEFORE.filter((role) => (CLASS_IDS as readonly string[]).includes(role))
const waiting = ROLES_BEFORE.filter((role) => !(CLASS_IDS as readonly string[]).includes(role))
const added = CLASS_IDS.filter((id) => !(ROLES_BEFORE as readonly string[]).includes(id))

describe('the classes rules saved with roles have on (decision 630)', () => {
  it('are none where every role was off', () => {
    expect(classesAfterRoles([])).toEqual([])
  })

  it('are the roles that became classes, as each was, with the classes that never were roles', () => {
    for (const role of kept) expect(classesAfterRoles([role]), role).toEqual(CLASS_IDS.filter((id) => id === role || added.includes(id)))
    expect(classesAfterRoles([...ROLES_BEFORE])).toEqual([...CLASS_IDS])
  })

  it('drop the roles that wait: one of them alone leaves the classes that never were roles', () => {
    for (const role of waiting) expect(classesAfterRoles([role]), role).toEqual(added)
  })

  it('are in the classes’ own order, whatever order the roles were kept in', () => {
    expect(classesAfterRoles([...kept].reverse())).toEqual(CLASS_IDS.filter((id) => (kept as readonly string[]).includes(id) || added.includes(id)))
  })

  it('are nothing for what is no list of roles: the schema then refuses the rules', () => {
    expect(classesAfterRoles(undefined)).toBeUndefined()
    expect(classesAfterRoles('lifekeeper')).toBeUndefined()
  })
})

describe('rules of an older version, brought up to date', () => {
  const [role] = kept
  const objects = [{ item: 'potion', quantity: 3 }]

  it('keep their objects when they were saved since campaigns give some, and have classes in their roles’ place', () => {
    expect(rulesUpToDate({ version: 4, roles: [role], items: objects }, 'before-classes')).toEqual({ version: 4, classes: classesAfterRoles([role]), items: objects })
  })

  it('give no object when they were saved before, and lose their common moves, their move groups and their item packs', () => {
    const before = { version: 2, roles: [role], commonMoves: ['shared'], moveGroups: [], itemPacks: [], items: objects }
    expect(rulesUpToDate(before, 'before-objects')).toEqual({ version: 2, classes: classesAfterRoles([role]), items: [] })
  })

  it('have no class on when they were saved before there were roles', () => {
    expect(rulesUpToDate({ version: 1 }, 'before-objects')).toEqual({ version: 1, classes: [], items: [] })
  })

  it('leave what is not rules as it is, for the schema to refuse', () => {
    expect(rulesUpToDate('rules', 'before-classes')).toBe('rules')
    expect(rulesUpToDate(null, 'before-classes')).toBeNull()
    expect(rulesUpToDate([], 'before-classes')).toEqual([])
  })
})
