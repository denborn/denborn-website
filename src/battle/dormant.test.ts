/**
 * Fights as they were played on 2026-12-09, before the classes (decisions 610
 * to 665), each kept as the fingerprint of its whole log.
 *
 * A class's features sleep in a Pokémon that has none (decision 623): while
 * they are built, none of these fights may change, down to the random numbers
 * the engine draws. They are chosen for what the features touch: accuracy
 * under Gravity, screens and what breaks them, heals at full HP, a move out
 * of PP, redirection, statuses and their chances, priority, critical hits,
 * what a round's end does, Run, a Pokémon downed and revived. Their Pokémon
 * are the sturdiest there are, so that each fight lasts its script.
 *
 * A change that means to alter a fight without features records them anew,
 * and says so.
 */
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { BattleRuleError, type DenbornBattle, type RoundAction } from './denborn-battle'
import { play } from './random-play'
import { bag, enemy, move, player, round, seedNumber, start, struggle } from './test-kit'

const fingerprint = (log: readonly string[]): string => createHash('sha256').update(log.join('\n')).digest('hex').slice(0, 16)

type Script = readonly Record<string, RoundAction>[]

/** The whole log of a fight played round by round, as scripted, until it ends; `before` acts while a round's actions are chosen. */
function scripted(battle: DenbornBattle, rounds: Script, before: (battle: DenbornBattle, at: number) => void = () => undefined): string[] {
  const log = [...battle.opening.log]
  for (const [at, actions] of rounds.entries()) {
    if (battle.ended) break
    before(battle, at)
    log.push(...round(battle, Object.fromEntries(Object.entries(actions).filter(([id, action]) => allowed(battle, id, action)))).log)
  }
  return log
}

/** Whether a scripted action can still be chosen: its Pokémon may have fallen or be held to a move, its target may be gone. Splash stands in. */
function allowed(battle: DenbornBattle, id: string, action: RoundAction): boolean {
  const request = battle.request(id)
  if (!request.canAct || request.forced) return false
  try {
    battle.checkAction(id, action)
    return true
  } catch (error) {
    if (error instanceof BattleRuleError) return false
    throw error
  }
}

/** A script's rounds, played over again. */
const again = (times: number, rounds: Script): Script => Array.from({ length: times }, () => rounds).flat()

/** As sturdy as a Pokémon gets: the fights are about what happens, not about who wins. */
const STURDY = { level: 100, evs: { hp: 252, atk: 0, def: 252, spa: 0, spd: 252, spe: 0 } }

const FIGHTS: Record<string, () => string[]> = {
  'accuracy under Gravity': () =>
    scripted(
      start(
        [player('a', 'Blissey', ['gravity', 'hypnosis', 'focusblast', 'zapcannon'], STURDY), player('b', 'Chansey', ['thunder', 'dynamicpunch', 'sing'], STURDY)],
        [enemy('x', 'Wobbuffet', ['hypnosis', 'dynamicpunch', 'zapcannon'], STURDY), enemy('y', 'Alomomola', ['sing', 'focusblast', 'thunder'], STURDY)],
      ),
      [
        { a: move('focusblast', 'x'), b: move('thunder', 'y'), x: move('dynamicpunch', 'a'), y: move('focusblast', 'b') },
        { a: move('gravity'), b: move('thunder', 'x'), x: move('dynamicpunch', 'b'), y: move('sing', 'a') },
        ...again(3, [
          { a: move('hypnosis', 'x'), b: move('dynamicpunch', 'y'), x: move('zapcannon', 'b'), y: move('focusblast', 'a') },
          { a: move('zapcannon', 'y'), b: move('sing', 'x'), x: move('hypnosis', 'a'), y: move('thunder', 'b') },
          { a: move('focusblast', 'x'), b: move('thunder', 'y'), x: move('dynamicpunch', 'a'), y: move('sing', 'b') },
        ]),
      ],
    ),

  'screens, their length and what breaks them': () =>
    scripted(
      start(
        [player('w', 'Blissey', ['reflect', 'lightscreen', 'seismictoss'], { ...STURDY, item: 'lightclay' }), player('v', 'Chansey', ['reflect', 'lightscreen', 'tackle'], STURDY)],
        [enemy('x', 'Wobbuffet', ['brickbreak', 'crosschop', 'rockslide'], STURDY), enemy('y', 'Alomomola', ['surf', 'psychic', 'psychicfangs'], STURDY)],
      ),
      [
        { w: move('reflect'), v: move('tackle', 'x'), x: move('crosschop', 'v'), y: move('surf') },
        { w: move('lightscreen'), v: move('tackle', 'y'), x: move('rockslide'), y: move('psychic', 'w') },
        { w: move('seismictoss', 'x'), v: move('tackle', 'x'), x: move('crosschop', 'w'), y: move('surf') },
        { w: move('seismictoss', 'y'), v: move('tackle', 'y'), x: move('rockslide'), y: move('psychic', 'v') },
        { w: move('seismictoss', 'x'), v: move('tackle', 'x'), x: move('brickbreak', 'w'), y: move('surf') },
        { w: move('seismictoss', 'y'), v: move('reflect'), x: move('crosschop', 'v'), y: move('psychic', 'w') },
        { w: move('seismictoss', 'x'), v: move('lightscreen'), x: move('rockslide'), y: move('surf') },
        ...again(2, [
          { w: move('seismictoss', 'y'), v: move('tackle', 'x'), x: move('crosschop', 'w'), y: move('psychic', 'v') },
          { w: move('seismictoss', 'x'), v: move('tackle', 'y'), x: move('rockslide'), y: move('surf') },
        ]),
        { w: move('reflect'), v: move('tackle', 'y'), x: move('crosschop', 'v'), y: move('psychicfangs', 'w') },
        { w: move('seismictoss', 'y'), v: move('tackle', 'x'), x: move('crosschop', 'w'), y: move('psychic', 'v') },
      ],
    ),

  'heals at full HP and after a hit': () =>
    scripted(
      start(
        [player('h', 'Blissey', ['healpulse', 'lifedew', 'softboiled', 'healbell'], STURDY), player('t', 'Chansey', ['pollenpuff', 'wish', 'painsplit', 'aromatherapy'], STURDY)],
        [enemy('x', 'Wobbuffet', ['superfang', 'tackle', 'toxic'], STURDY), enemy('y', 'Alomomola', ['present', 'healpulse', 'wish'], STURDY)],
      ),
      [
        { h: move('healpulse', 't'), t: move('wish'), x: move('tackle', 'h'), y: move('wish') },
        { h: move('lifedew'), t: move('pollenpuff', 'h'), x: move('superfang', 't'), y: move('healpulse', 'x') },
        { h: move('healpulse', 't'), t: move('painsplit', 'x'), x: move('toxic', 'h'), y: move('present', 't') },
        { h: move('healbell'), t: move('pollenpuff', 'x'), x: move('superfang', 'h'), y: move('present', 'x') },
        { h: move('lifedew'), t: move('wish'), x: move('toxic', 't'), y: move('present', 'h') },
        { h: move('softboiled'), t: move('aromatherapy'), x: move('superfang', 't'), y: move('healpulse', 'x') },
        { h: move('healpulse', 't'), t: move('painsplit', 'h'), x: move('tackle', 'h'), y: move('present', 't') },
        { h: move('lifedew'), t: move('pollenpuff', 'h'), x: move('superfang', 'h'), y: move('wish') },
      ],
    ),

  'a move out of PP, then Struggle': () =>
    scripted(
      start([player('p', 'Blissey', ['thunderbolt'], { ...STURDY, pp: { thunderbolt: 1, splash: 0 } })], [enemy('x', 'Chansey', ['tackle'], STURDY)]),
      [{ p: move('thunderbolt', 'x'), x: move('tackle', 'p') }, ...again(5, [{ p: struggle, x: move('tackle', 'p') }])],
    ),

  'redirection by a move and by an Ability': () =>
    scripted(
      start(
        [
          player('f', 'Blissey', ['followme', 'moonblast'], STURDY),
          player('r', 'Chansey', ['thunderbolt'], { ...STURDY, ability: 'Lightning Rod' }),
          player('s', 'Alomomola', ['surf'], { ...STURDY, ability: 'Storm Drain' }),
        ],
        [
          enemy('x', 'Wobbuffet', ['thunderbolt', 'thunderwave'], STURDY),
          enemy('y', 'Chansey', ['waterpulse', 'thunderbolt'], STURDY),
          enemy('z', 'Blissey', ['flamethrower', 'ragepowder'], STURDY),
        ],
      ),
      [
        { f: move('followme'), r: move('thunderbolt', 'y'), s: move('surf'), x: move('thunderbolt', 'r'), y: move('waterpulse', 'r'), z: move('flamethrower', 's') },
        { f: move('moonblast', 'x'), r: move('thunderbolt', 'x'), s: move('surf'), x: move('thunderwave', 'f'), y: move('thunderbolt', 'f'), z: move('flamethrower', 'r') },
        { f: move('followme'), r: move('thunderbolt', 'z'), s: move('surf'), x: move('thunderbolt', 'f'), y: move('waterpulse', 'f'), z: move('flamethrower', 's') },
        { f: move('moonblast', 'y'), r: move('thunderbolt', 'y'), s: move('surf'), x: move('thunderbolt', 'f'), y: move('waterpulse', 'r'), z: move('ragepowder') },
        { f: move('moonblast', 'x'), r: move('thunderbolt', 'x'), s: move('surf'), x: move('thunderwave', 'r'), y: move('thunderbolt', 's'), z: move('ragepowder') },
        { f: move('followme'), r: move('thunderbolt', 'y'), s: move('surf'), x: move('thunderbolt', 'r'), y: move('waterpulse', 's'), z: move('flamethrower', 'r') },
      ],
    ),

  'statuses, their chances and lowered stats': () =>
    scripted(
      start(
        [player('a', 'Dunsparce', ['scald', 'rockslide', 'bite', 'thunderwave'], STURDY), player('b', 'Chansey', ['willowisp', 'confuseray', 'sludgebomb', 'growl'], STURDY)],
        [enemy('x', 'Wobbuffet', ['spore', 'growl', 'bite', 'icebeam'], { ...STURDY, ability: 'Intimidate' }), enemy('y', 'Alomomola', ['icebeam', 'lovelykiss', 'psychic', 'scald'], STURDY)],
      ),
      [
        { a: move('scald', 'x'), b: move('willowisp', 'y'), x: move('growl'), y: move('icebeam', 'a') },
        { a: move('thunderwave', 'y'), b: move('confuseray', 'x'), x: move('spore', 'b'), y: move('psychic', 'b') },
        ...again(4, [
          { a: move('rockslide'), b: move('sludgebomb', 'x'), x: move('bite', 'a'), y: move('lovelykiss', 'a') },
          { a: move('bite', 'y'), b: move('growl'), x: move('icebeam', 'b'), y: move('scald', 'b') },
          { a: move('scald', 'y'), b: move('sludgebomb', 'y'), x: move('bite', 'b'), y: move('icebeam', 'a') },
        ]),
      ],
    ),

  'priority, punches and the Bag': () =>
    scripted(
      start(
        [player('q', 'Blissey', ['extremespeed', 'machpunch', 'bulletpunch', 'dynamicpunch', 'quickattack'], STURDY), player('k', 'Chansey', ['fakeout', 'firepunch', 'icepunch', 'thunderpunch', 'megapunch'], STURDY)],
        [enemy('x', 'Wobbuffet', ['suckerpunch', 'iceshard', 'quickattack', 'fakeout'], STURDY), enemy('y', 'Alomomola', ['fakeout', 'suckerpunch', 'megapunch', 'aquajet'], STURDY)],
      ),
      [
        { q: move('extremespeed', 'x'), k: move('fakeout', 'y'), x: move('fakeout', 'q'), y: move('fakeout', 'k') },
        { q: move('machpunch', 'y'), k: move('firepunch', 'x'), x: move('suckerpunch', 'k'), y: move('megapunch', 'k') },
        { q: bag('potion', 'k', { heal: 20 }), k: move('icepunch', 'y'), x: move('iceshard', 'q'), y: move('suckerpunch', 'q') },
        { q: move('dynamicpunch', 'y'), k: move('thunderpunch', 'y'), x: move('quickattack', 'k'), y: move('aquajet', 'q') },
        { q: move('bulletpunch', 'x'), k: move('megapunch', 'x'), x: move('suckerpunch', 'q'), y: move('megapunch', 'k') },
        { q: move('quickattack', 'y'), k: bag('potion', 'q', { heal: 20 }), x: move('iceshard', 'k'), y: move('suckerpunch', 'k') },
        ...again(2, [
          { q: move('dynamicpunch', 'x'), k: move('firepunch', 'y'), x: move('suckerpunch', 'q'), y: move('aquajet', 'k') },
          { q: move('machpunch', 'x'), k: move('megapunch', 'y'), x: move('quickattack', 'q'), y: move('megapunch', 'q') },
        ]),
      ],
    ),

  'critical hits and moves that hit several times': () =>
    scripted(
      start(
        [player('g', 'Blissey', ['watershuriken', 'nightslash', 'focusenergy', 'iciclespear'], STURDY), player('c', 'Chansey', ['iciclespear', 'razorshell', 'focusenergy', 'stoneedge'], STURDY)],
        [enemy('x', 'Wobbuffet', ['nightslash', 'psychocut', 'stoneedge', 'focusenergy'], STURDY), enemy('y', 'Alomomola', ['airslash', 'aurasphere', 'watershuriken', 'hydropump'], STURDY)],
      ),
      [
        { g: move('focusenergy'), c: move('focusenergy'), x: move('focusenergy'), y: move('watershuriken', 'g') },
        ...again(4, [
          { g: move('watershuriken', 'x'), c: move('stoneedge', 'y'), x: move('nightslash', 'g'), y: move('airslash', 'c') },
          { g: move('nightslash', 'y'), c: move('iciclespear', 'x'), x: move('psychocut', 'c'), y: move('hydropump', 'g') },
          { g: move('iciclespear', 'y'), c: move('razorshell', 'x'), x: move('stoneedge', 'c'), y: move('aurasphere', 'c') },
        ]),
      ],
    ),

  "what a round's end does": () =>
    scripted(
      start(
        [player('e', 'Blissey', ['grassyterrain', 'leechseed', 'toxic', 'seismictoss'], { ...STURDY, item: 'leftovers' }), player('d', 'Chansey', ['sandstorm', 'willowisp', 'protect', 'tackle'], STURDY)],
        [enemy('x', 'Wobbuffet', ['leechseed', 'toxic', 'tackle'], { ...STURDY, item: 'blacksludge' }), enemy('y', 'Alomomola', ['aquaring', 'raindance', 'scald'], STURDY)],
      ),
      [
        { e: move('grassyterrain'), d: move('willowisp', 'x'), x: move('toxic', 'e'), y: move('aquaring') },
        { e: move('leechseed', 'y'), d: move('sandstorm'), x: move('leechseed', 'd'), y: move('scald', 'e') },
        { e: move('toxic', 'y'), d: move('protect'), x: move('tackle', 'd'), y: move('raindance') },
        ...again(3, [
          { e: move('seismictoss', 'x'), d: move('tackle', 'y'), x: move('tackle', 'e'), y: move('scald', 'd') },
          { e: move('seismictoss', 'y'), d: move('protect'), x: move('tackle', 'd'), y: move('scald', 'e') },
        ]),
      ],
    ),

  'Run, a Speed exchange, a Pokémon downed and one revived': () =>
    scripted(
      start(
        [player('m', 'Blissey', ['softboiled', 'seismictoss'], STURDY), player('n', 'Chansey', ['tackle'], { ...STURDY, hp: 1 }), player('o', 'Alomomola', ['bodyslam'], STURDY)],
        [enemy('x', 'Wobbuffet', ['thunderbolt', 'discharge'], STURDY), enemy('y', 'Chansey', ['brickbreak', 'earthquake'], STURDY)],
      ),
      [
        { m: move('seismictoss', 'x'), o: move('bodyslam', 'y'), x: move('thunderbolt', 'n'), y: move('brickbreak', 'o') },
        { m: move('softboiled'), o: move('bodyslam', 'y'), x: move('discharge'), y: move('earthquake') },
        { m: bag('revive', 'n', { revive: 'half' }), o: move('bodyslam', 'y'), x: move('discharge'), y: move('earthquake') },
        { m: move('seismictoss', 'x'), n: move('tackle', 'x'), o: move('bodyslam', 'x'), x: move('thunderbolt', 'm'), y: move('brickbreak', 'n') },
        { m: move('softboiled'), n: move('tackle', 'y'), o: move('bodyslam', 'y'), x: move('discharge'), y: move('earthquake') },
        { m: move('seismictoss', 'y'), n: move('tackle', 'y'), o: move('bodyslam', 'x'), x: move('thunderbolt', 'o'), y: move('brickbreak', 'm') },
      ],
      (battle, at) => {
        // The two at the ends of the line trade places before the fourth round; two trade their Speed before the fifth.
        if (at === 3) battle.run('m', battle.combatant('o').position)
        if (at === 4) battle.exchangeSpeed('m', 'o')
      },
    ),
}

const SCRIPTED: Record<string, string> = {
  'accuracy under Gravity': 'c78a0460ad743ae5',
  'screens, their length and what breaks them': 'd00a1249311ba1b7',
  'heals at full HP and after a hit': '896dc6838a80c61b',
  'a move out of PP, then Struggle': 'b9b82e9d9bbdeb94',
  'redirection by a move and by an Ability': 'a57c589f14e3a114',
  'statuses, their chances and lowered stats': '25a77b1c2525dee2',
  'priority, punches and the Bag': 'dca252164d3ee572',
  'critical hits and moves that hit several times': 'f1b67795a59ac50f',
  "what a round's end does": '577fa3e60dcd84da',
  'Run, a Speed exchange, a Pokémon downed and one revived': '9b5e903b4e610b33',
}

/** The 24 fights of random, legal choices that the snapshot test plays, in their order. */
const RANDOM: readonly string[] = [
  'b3775cf8a1b6cc25',
  '42c6042b6841811e',
  '639aeaeec93d63c6',
  '5ef95ed2352c40c0',
  '0e608c0c78f2452a',
  'e2ee1e0b384ad8cd',
  'f495e7f3a6867b13',
  'e99b2dc67800141c',
  '7a2f3524ae0a3381',
  'ad6dd236449f8075',
  '5efefe4a3d0adb13',
  '159d6bf0092fa136',
  '6a81d480ca10640c',
  '9cbdf8b62dc1cd7d',
  'd88f836c252986df',
  '7a640cf41f332c78',
  '257ac4cff0903c4c',
  '6015aef345585e8a',
  '1628cb3c5b50dcbe',
  '629a6c9325601d14',
  '538c24042be56dcb',
  'dc6466faf44e777a',
  'a57cbf64af8be08e',
  'f9b11adbfc13d67a',
]

describe('fights without a feature', () => {
  it('are played as they were before the classes', () => {
    expect(Object.fromEntries(Object.entries(FIGHTS).map(([name, fight]) => [name, fingerprint(fight())]))).toEqual(SCRIPTED)
  })

  it('are played as they were before the classes, whatever is chosen', () => {
    expect(Array.from({ length: 24 }, (_, at) => fingerprint(play(seedNumber(at + 1), at + 1, false).log))).toEqual(RANDOM)
  })
})
