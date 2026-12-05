import { describe, expect, it } from 'vitest'
import type { DenbornBattle } from '../../battle/denborn-battle'
import { enemy, move, player, round, start } from '../../battle/test-kit'
import type { PlayerFight } from '../../shared/protocol/battle'
import { roundCues } from './round-cues'
import { roundScript } from './round-script'

type Combatant = PlayerFight['combatants'][number]

/** A Pokémon as the round stood before it, with only what its sounds and its script read of it. */
const before = (id: string, species: string, disguisedAs?: string): Combatant => ({ id, species, volatiles: [] as string[], ...(disguisedAs ? { disguisedAs } : {}) }) as Combatant

/** The sounds of a round written by hand, in the engine's form, every message having its sentence. */
function cuesOf(log: string[], standing: Combatant[] = []) {
  const played = { log, before: standing }
  return roundCues(played, roundScript({ ...played, events: [] }))
}
const heard = (log: string[], standing?: Combatant[]) => [...cuesOf(log, standing).atStep.values()].flat()

describe("a round's sounds", () => {
  it('hits as the games do, by how well the move landed on each of its targets', () => {
    expect(heard(['|move|a|Tackle|b', '|-damage|b|80/100'])).toEqual([{ cue: 'hit', effect: 'normal' }])
    expect(heard(['|move|a|Thunderbolt|b', '|-supereffective|b', '|-damage|b|20/100'])).toEqual([{ cue: 'hit', effect: 'super' }])
    // A spread move: each target is hit by how it landed on that one.
    expect(heard(['|move|a|Surf|b|[spread] b,c', '|-resisted|c', '|-damage|b|50/100', '|-damage|c|90/100'])).toEqual([
      { cue: 'hit', effect: 'normal' },
      { cue: 'hit', effect: 'weak' },
    ])
    // How the last move landed is forgotten at the next one.
    expect(heard(['|move|a|Thunderbolt|b', '|-supereffective|b', '|move|c|Tackle|b', '|-damage|b|20/100'])).toEqual([{ cue: 'hit', effect: 'normal' }])
  })

  it('is heard at the step that shows the hit', () => {
    const { atStep } = cuesOf(['|move|a|Thunderbolt|b', '|-supereffective|b', '|-damage|b|20/100'])
    expect([...atStep.keys()]).toEqual([2])
  })

  it('hears damage from anything but a move as nothing', () => {
    expect(heard(['|-damage|b|80/100|[from] psn'])).toEqual([])
  })

  it('raises and lowers stats', () => {
    expect(heard(['|-boost|a|atk|2', '|-unboost|b|spe|1', '|-boost|a|def|0'])).toEqual([{ cue: 'statUp' }, { cue: 'statDown' }, { cue: 'statUp' }])
  })

  it('cries lowered as a Pokémon falls, then falls', () => {
    const standing = [before('foe', 'gyarados'), before('one', 'pikachu')]
    expect(heard(['|denborn|fainted|foe'], standing)).toEqual([{ cue: 'cry', species: 'gyarados', lowered: true }, { cue: 'faint' }])
    expect(heard(['|denborn|downed|one|1'], standing)).toEqual([{ cue: 'cry', species: 'pikachu', lowered: true }, { cue: 'faint' }])
    // One already down that dies falls no further.
    expect(heard(['|denborn|died|one'], standing)).toEqual([])
  })

  it('cries as the form a Pokémon took during the round', () => {
    expect(heard(['|-formechange|foe|Darmanitan-Zen', '|denborn|fainted|foe'], [before('foe', 'darmanitan')])).toContainEqual({ cue: 'cry', species: 'darmanitanzen', lowered: true })
  })

  it('names those who came onto the field, crying as the one they pass for', () => {
    const standing = [before('one', 'zoroark', 'two'), before('two', 'pikachu'), before('foe', 'gyarados')]
    expect(cuesOf(['|switch|one|Zoroark, L50, M|100/100', '|switch|two|Pikachu, L50|100/100', '|switch|foe|Gyarados, L50|100/100'], standing).entered).toEqual([
      { id: 'one', species: 'pikachu' },
      { id: 'two', species: 'pikachu' },
      { id: 'foe', species: 'gyarados' },
    ])
  })
})

describe("a round's sounds, on the engine's own lines", () => {
  /** A round as it leaves the table: each Pokémon named by its id. */
  function played(battle: DenbornBattle, actions: Parameters<typeof round>[1]) {
    const standing = battle.combatants()
    const result = round(battle, actions)
    return { log: result.log.map((line) => line.replace(/p[12][a-f]?: [PE][1-6]/g, (identity) => battle.whoIs(identity) ?? identity)), events: result.events, before: standing }
  }

  it('hears a super effective hit as one, the engine telling it before the hit', () => {
    const battle = start([player('one', 'Pikachu', ['thunderbolt'])], [enemy('foe', 'Gyarados', ['splash'])])
    const last = played(battle, { one: move('thunderbolt', 'foe') })
    expect([...roundCues(last, roundScript(last)).atStep.values()].flat()).toContainEqual({ cue: 'hit', effect: 'super' })
  })
})
