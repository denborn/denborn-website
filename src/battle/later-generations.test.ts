/**
 * What the Pokémon of Generations 2 to 5 bring to a fight that the first 151
 * did not: a disguise (Illusion, decision 384), Denborn's own Sketch
 * (decision 386), and Abilities that count turns or look along a line.
 */
import { describe, expect, it } from 'vitest'
import { DenbornBattle, type RoundResult } from './denborn-battle'
import { bag, enemy, move, player, round, start, timeline, wait } from './test-kit'

/** Who each line of a kind is about, in order. */
function about(battle: DenbornBattle, result: RoundResult, kind: string): (string | undefined)[] {
  return result.log.filter((line) => line.split('|')[1] === kind).map((line) => battle.whoIs(line.split('|')[2] ?? ''))
}

const movesOf = (battle: DenbornBattle, id: string): string[] => battle.combatant(id).moves.map((slot) => slot.id)

describe('Illusion: a Pokémon that passes for the last of its line', () => {
  const disguised = () =>
    start(
      [player('fox', 'Zoroark', ['tackle'], { ability: 'Illusion' }), player('bear', 'Snorlax', ['tackle'])],
      [enemy('foe', 'Machamp', ['tackle', 'swift'])],
    )

  it('is told as that Pokémon by its view, and every line of the log still finds the one it is about', () => {
    const battle = disguised()
    expect(battle.combatant('fox')).toMatchObject({ species: 'zoroark', disguisedAs: 'bear' })
    expect(battle.combatant('bear').disguisedAs).toBeUndefined()

    // Both use Tackle: each move is its own user's, the disguised one's too.
    const result = round(battle, { fox: move('tackle', 'foe'), bear: move('tackle', 'foe') })
    expect(about(battle, result, 'move').sort()).toEqual(['bear', 'foe', 'fox'])
    expect(timeline(battle, result)).toContain('move fox tackle foe')
    expect(battle.combatant('fox').disguisedAs).toBe('bear')
  })

  it('ends when a hit lands on it: the damage is its own, and the log says the disguise is gone', () => {
    const battle = disguised()
    const result = round(battle, { foe: move('tackle', 'fox') })
    expect(about(battle, result, '-damage')).toEqual(['fox'])
    expect(about(battle, result, 'replace')).toEqual(['fox'])
    expect(battle.combatant('fox').disguisedAs).toBeUndefined()
    expect(battle.combatant('fox').hp).toBeLessThan(battle.combatant('fox').maxHp)
    expect(battle.combatant('bear').hp).toBe(battle.combatant('bear').maxHp)
  })

  it('is no disguise for the last of its line, which has nobody to pass for', () => {
    const battle = start([player('bear', 'Snorlax', ['tackle']), player('fox', 'Zoroark', ['tackle'], { ability: 'Illusion' })], [enemy('foe', 'Machamp', ['tackle'])])
    expect(battle.combatant('fox').disguisedAs).toBeUndefined()
  })

  it('is kept by a battle taken up again', () => {
    const battle = disguised()
    round(battle)
    const again = DenbornBattle.restore(battle.snapshot())
    expect(again.combatant('fox').disguisedAs).toBe('bear')
    expect(round(again, { foe: move('tackle', 'fox') }).log).toEqual(round(battle, { foe: move('tackle', 'fox') }).log)
  })
})

describe('Sketch, Denborn\'s own (decision 386)', () => {
  // The foe is the faster of the two: by the painter's turn, Swift is the last move it used.
  const sketching = (moves: string[]) => start([player('painter', 'Smeargle', moves)], [enemy('foe', 'Jolteon', ['swift', 'tackle'])])

  it('adds the move copied to the user\'s moves, and stays itself with its PP spent', () => {
    const battle = sketching(['sketch'])
    round(battle, { painter: move('sketch', 'foe'), foe: move('swift') })
    expect(movesOf(battle, 'painter')).toEqual(['sketch', 'splash', 'swift'])
    expect(battle.combatant('painter').moves[0]).toMatchObject({ id: 'sketch', pp: 0 })
    expect(battle.combatant('painter').sketched).toEqual(['swift'])
    // The copy is used like any of its moves.
    expect(battle.request('painter').moves.map((option) => option.id)).toContain('swift')
  })

  it('with six moves, takes the place of the first that is not Sketch: the others move up and the copy goes last', () => {
    const battle = sketching(['tackle', 'sketch', 'growl', 'leer', 'harden', 'rest'])
    round(battle, { painter: move('sketch', 'foe'), foe: move('swift') })
    expect(movesOf(battle, 'painter')).toEqual(['sketch', 'growl', 'leer', 'harden', 'rest', 'swift'])
  })

  it('fails on a move the user already has, and changes nothing', () => {
    const battle = sketching(['sketch', 'swift'])
    round(battle, { painter: move('sketch', 'foe'), foe: move('swift') })
    expect(movesOf(battle, 'painter')).toEqual(['sketch', 'swift', 'splash'])
    expect(battle.combatant('painter').sketched).toBeUndefined()
  })
})

describe('Abilities that count turns, on Denborn\'s turns', () => {
  it('Truant: a turn spent waiting or on the Bag is a turn spent, and it loafs through the next', () => {
    const lazy = () => start([player('sloth', 'Slaking', ['tackle'], { ability: 'Truant' })], [enemy('foe', 'Snorlax', ['tackle'])])
    for (const first of [wait, bag('potion', 'sloth', { heal: 20 })]) {
      const battle = lazy()
      round(battle, { sloth: first })
      expect(timeline(battle, round(battle, { sloth: move('tackle', 'foe') }))).toContain('cant sloth ability: Truant')
    }
  })

  it('Slow Start counts the rounds its Pokémon stands through: a fall and a revival neither restart it nor count', () => {
    /** The round at whose end Slow Start is said to be over. */
    const endsAt = (battle: DenbornBattle, plays: Record<number, Parameters<typeof round>[1]> = {}): number => {
      for (let n = 1; n <= 12; n++) {
        if (round(battle, plays[n]).log.some((line) => line.includes('|Slow Start') && line.startsWith('|-end|') && !line.includes('[silent]'))) return n
      }
      return 0
    }
    const alone = start([player('giant', 'Regigigas', ['tackle'], { ability: 'Slow Start' })], [enemy('foe', 'Chansey', ['seismictoss'])])
    const standing = endsAt(alone)
    expect(standing).toBeGreaterThan(1)

    // Down in the first round, before its end; brought back during the second, which it then stands through.
    const fallen = start([player('giant', 'Regigigas', ['tackle'], { ability: 'Slow Start', hp: 40 }), player('friend', 'Chansey', ['softboiled'])], [enemy('foe', 'Chansey', ['seismictoss'])])
    expect(endsAt(fallen, { 1: { foe: move('seismictoss', 'giant') }, 2: { friend: bag('revive', 'giant', { revive: 'half' }) } })).toBe(standing + 1)
  })
})

describe('Abilities that look along a line, on a line of four', () => {
  it('Storm Drain draws a Water move only from where its user reaches, as Lightning Rod does', () => {
    const drawn = (at: number): boolean => {
      const line = ['a', 'b', 'c', 'd'].map((id, index) => (index === at ? player(id, 'Gastrodon', ['tackle'], { ability: 'Storm Drain' }) : player(id, 'Snorlax', ['tackle'])))
      const battle = start(line, [enemy('foe', 'Starmie', ['watergun'])])
      round(battle, { foe: move('watergun', 'b') })
      return battle.combatant('b').hp === battle.combatant('b').maxHp
    }
    // A lone foe faces the two in the middle: only there is the holder within its reach.
    expect([0, 2, 3].map(drawn)).toEqual([false, true, false])
  })

  it('Minus counts an ally with Plus anywhere on its line, as the engine does of any ally', () => {
    const dealt = (farAlly: string, ability: string): number => {
      const players = [player('a', 'Manectric', ['thunderbolt'], { ability: 'Minus' }), player('b', 'Snorlax', ['tackle']), player('c', 'Snorlax', ['tackle']), player('d', farAlly, ['tackle'], { ability })]
      const battle = start(players, ['w', 'x', 'y', 'z'].map((id) => enemy(id, 'Snorlax', ['tackle'])))
      round(battle, { a: move('thunderbolt', 'w') })
      return battle.combatant('w').maxHp - battle.combatant('w').hp
    }
    expect(dealt('Plusle', 'Plus')).toBeGreaterThan(dealt('Plusle', 'Static'))
  })
})
