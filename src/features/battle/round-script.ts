/**
 * A round as it is told: the engine's log turned into steps, each with what
 * is said, who comes onto the scene, and how the Pokémon stand after it
 * (decision 91). Playing the steps one after the other, from how everyone
 * stood before the round, ends exactly where the fight now stands.
 *
 * The steps only show what the engine decided. Which message a line gets
 * follows the way Pokémon Showdown reads its own log (battle-text-parser.ts
 * of its client, MIT licence): the engine writes the line, that reading names
 * the message (`start.disable`, `damage.brn`, `block.protect`), and the games'
 * own text says it (decision 154). A message the games have no sentence for
 * is not said, and its effect (HP, status) is still played; a kind of line
 * this module does not know at all is listed in `unknown`, so that a test can
 * say so.
 */
import { MAJOR_STATUSES } from '../../game-rules/bag-effects'
import type { PlayerFight } from '../../shared/protocol/battle'

type Combatant = PlayerFight['combatants'][number]
type Played = PlayerFight['last']

/** What is said at a step: a message by its name, and what fills its gaps (combatant ids, the ids of a move, an item, an Ability, a type). */
export interface Said {
  key: string
  /** The Pokémon the sentence names, in the order of its gaps: the first is the one the engine's line is about. */
  pokemon?: string[]
  /** The Pokémon the line came from, and the one it is aimed at, when the sentence names them. */
  source?: string | undefined
  target?: string | undefined
  move?: string | undefined
  item?: string | undefined
  ability?: string | undefined
  type?: string | undefined
  number?: number | undefined
  /** The feature of a class that acted (decision 628). */
  feature?: string | undefined
}

/** A class's feature named on the scene, in the band an Ability's name comes in (decision 628). */
const FEATURE_BAND = 'feature'
/** What a feature says once named, by the feature: `own.feature.lifeline`. */
const FEATURE_SENTENCE = 'own.feature.'

/** What a step names in a band on its Pokémon's side, instead of saying it in the message band: an Ability that acts (decision 165), or a class's feature (decision 628). */
export function isBand(said: Said | undefined): boolean {
  return said?.key === 'ability' || said?.key === FEATURE_BAND
}

export interface Step {
  said?: Said
  /** The Pokémon this step is about, the one acting first: they come onto the scene. */
  show: string[]
  /**
   * What changes for a Pokémon at this step. `species`: the form it takes, or goes back to (decision 383). `revealed`: it
   * no longer passes for another (Illusion, decision 384). `dynamax`: it becomes giant, or back to its size (`null`).
   */
  change?: {
    id: string
    hp?: number
    maxHp?: number
    /** The HP it now holds above its maximum (decision 633); 0 for none left. */
    overHp?: number
    status?: string
    downed?: boolean
    dead?: boolean
    stacks?: number
    species?: string
    revealed?: true
    dynamax?: { gigantamax: boolean } | null
  }
  /** Who passes for whom while this step is told (decision 384): by the id of each disguised Pokémon, the id of the one it looks like, by whose name its sentence calls it. */
  masks?: Readonly<Record<string, string>>
  /** What the sprites do: the one acting lunges, the one hit recoils. */
  motion?: { attack?: string; hit?: string }
  /** The animation this step plays, as the engine's lines tell it (decision 438); which one answers it and how it is drawn is src/animations/'s. */
  animation?: StepAnimation
  /** How the weather or the terrain changes at this step: its engine id as it comes, `null` as it goes (decision 473). */
  field?: FieldChange
  /** A Pokémon's doll comes or goes at this step (decision 471): its Pokémon, and whether the doll now stands. */
  doll?: { id: string; stands: boolean }
}

export interface FieldChange {
  weather?: string | null
  terrain?: string | null
}

/** What lasts over the field at a step: the weather and the terrain, by their engine ids. */
export interface LastingField {
  weather: string | undefined
  terrain: string | undefined
}

/** The animation a step plays (decision 438): a move's, one the fan project shares among many moments, or one over the whole field. */
export type StepAnimation = MoveAnimation | CommonAnimation | FieldAnimation

/** A weather or a terrain, as it comes and at each round's end while it lasts (decision 473): played over the whole field. */
export interface FieldAnimation {
  kind: 'field'
  /** The fan project's name for it, after `Common:`. */
  name: string
}

/**
 * A move's animation as the round tells it (decisions 438 and 469): the move, who uses it and on whom. Essentials
 * plays a move once on the first target it reaches, again on each later hit (its hit number), not at all when every
 * target is missed, and a two-turn move's charging turn apart (its 011_Battle scripts, v21.1).
 */
export interface MoveAnimation {
  kind: 'move'
  move: string
  user: string
  /** The first Pokémon it is played on; none for a move with no target. */
  target?: string | undefined
  /** How many Pokémon the move is aimed at. */
  targets: number
  /** 0 for the move itself, then 1, 2… for its later hits. */
  hit: number
  /** Its charging turn. */
  charging?: true
  /** The user stands behind a doll (decision 471): it steps out to act. */
  behindDoll?: true
  /** What the move's turn did beyond its own line, which some moves draw apart (src/animations/which.ts). */
  facts?: MoveTurnFacts
}

/**
 * A shared animation (decision 465): a status taking hold or holding a Pokémon back, a stat going up or down, HP
 * restored, a Berry eaten, an item used, a shield, a hold, Leech Seed. Where Essentials plays each is read in its
 * 011_Battle scripts (v21.1); `user` is the Pokémon it is played on, `target` the other one when it has one.
 */
export interface CommonAnimation {
  kind: 'common'
  /** The fan project's name for it, after `Common:`. */
  name: string
  user: string
  target?: string | undefined
}

export interface MoveTurnFacts {
  /** The weather it was used in. */
  weather?: string
  /** It healed its target (Present, Pollen Puff). */
  healed?: true
  /** It broke the screens on its target's side (Brick Break, Psychic Fangs). */
  brokeScreens?: true
  /** Fickle Beam went all out. */
  allOut?: true
  /** It ended the room it would make. */
  endedRoom?: true
}

export interface RoundScript {
  steps: Step[]
  /** Kinds of line the engine wrote that this module has never heard of. */
  unknown: string[]
}

/** Kinds of line that say nothing and change nothing a player is shown: they are passed over. */
const SILENT = new Set([
  '', 'turn', 'upkeep', 'start', 'split', 'debug', 'player', 'teamsize', 'gametype', 'gen', 'tier', 'rule', 'switch', 'drag', 'swap', 'win', 'tie', 'faint', 't:', 'done', 'request', 'error',
  '-hint', '-message', '-anim', '-mustrecharge', '-swapsideconditions',
  '-zpower', '-zbroken', '-terastallize', '-center', '-combine', '-candynamax',
])

/** How a form is taken in a fight by an item or a move: Mega Evolution, Primal Reversion, Ultra Burst. */
export type Transform = 'mega' | 'primal' | 'ultra'

/**
 * The form a Pokémon takes by its item, as the engine writes it on the line after the form's own: how it is taken, and
 * what is said (Denborn's own words, decision 86: the games' name a trainer's Key Stone).
 */
const TAKEN_BY_ITEM: Record<string, { by: Transform; said: string }> = {
  '-mega': { by: 'mega', said: 'own.megaEvolved' },
  '-primal': { by: 'primal', said: 'own.primalReverted' },
  '-burst': { by: 'ultra', said: 'own.ultraBurst' },
}

/**
 * The two shared animations of a form taken, in Essentials' order (`pbMegaEvolve`, `pbPrimalReversion`): the first on
 * the Pokémon as it was, the second on its new form.
 */
export function transformAnimations(by: Transform, form: string): readonly [string, string] {
  const name = by === 'mega' ? 'MegaEvolution' : by === 'ultra' ? 'UltraBurst' : form.startsWith('kyogre') ? 'PrimalKyogre' : 'PrimalGroudon'
  return [name, `${name}2`]
}
/** Effects whose lines the games word as another's: Max Guard protects as Protect does. */
const SAID_AS: Record<string, string> = { maxguard: 'move: Protect' }

const STATUSES: ReadonlySet<string> = new Set(MAJOR_STATUSES)
const STATS = new Set(['atk', 'def', 'spa', 'spd', 'spe', 'accuracy', 'evasion'])
/** The stats as the engine spells them where a drop was stopped. */
const STAT_IDS: Record<string, string> = { Attack: 'atk', Defense: 'def', 'Special Attack': 'spa', 'Special Defense': 'spd', Speed: 'spe' }
/** What the engine writes as "activated" when it stopped something: read as a block. */
const BLOCKS = new Set([
  'ingrain', 'quickguard', 'wideguard', 'craftyshield', 'matblock', 'protect', 'mist', 'safeguard', 'electricterrain', 'mistyterrain', 'psychicterrain',
  'telepathy', 'stickyhold', 'suctioncups', 'aromaveil', 'flowerveil', 'sweetveil', 'disguise', 'safetygoggles', 'protectivepads',
])
/** What the engine writes as "activated" when it took hold of a Pokémon: read as a start. */
const HOLDS = new Set(['bind', 'wrap', 'clamp', 'whirlpool', 'firespin', 'magmastorm', 'sandtomb', 'infestation', 'snaptrap', 'thundercage', 'trapped'])
const ABILITIES_THAT_STOP_A_MOVE = new Set(['ability: Damp', 'ability: Dazzling', 'ability: Queenly Majesty', 'ability: Armor Tail'])
const ABILITIES_THAT_ABSORB = new Set(['dryskin', 'eartheater', 'voltabsorb', 'waterabsorb'])
const TAKES_AN_ITEM = new Set(['thief', 'covet', 'bestow', 'magician', 'pickpocket'])
/** What a Pokémon cannot be given twice: the failure says it already has it. */
const ALREADY = new Set(['brn', 'frz', 'par', 'psn', 'slp', 'rip', 'substitute', 'shedtail'])
const WEATHER_MOVES = new Set(['sunnyday', 'raindance', 'sandstorm', 'hail', 'snowscape', 'chillyreception'])
/**
 * The forms whose coming and going the games say in an Ability's own words, as Pokémon Showdown's client reads them: by
 * the form taken, the Ability, and whether the form is taken or left. The engine's line names no Ability for these.
 */
const FORM_WORDS: Record<string, { ability: string; message: 'transform' | 'transformEnd' }> = {
  darmanitanzen: { ability: 'zenmode', message: 'transform' },
  darmanitan: { ability: 'zenmode', message: 'transformEnd' },
}
/** The form a line gives a Pokémon: "Castform-Sunny", or the first of the details in "Darmanitan-Zen, L50, M". */
const formOf = (field: string | undefined): string => idOf((field ?? '').split(',')[0])

/** An engine name as an id: "move: Leech Seed" and "Leech Seed" both give "leechseed". */
const idOf = (name: string | undefined): string => (name ?? '').replace(/^[a-z]+:\s*/i, '').toLowerCase().replace(/[^a-z0-9]/g, '')
/** The item an effect is, when it is one: "item: Leftovers" gives "leftovers". */
const itemOf = (effect: string | undefined): string | undefined => (effect?.startsWith('item:') ? idOf(effect) : undefined)
/** A type a sentence can name: one, not the two of "Water/Ground". */
const oneType = (types: string): string | undefined => (types.includes('/') ? undefined : idOf(types))
/** The HP a line gives: "35/100", "35/100 brn" or "0 fnt". */
const hpOf = (field: string | undefined): number | undefined => {
  const match = /^(\d+)/.exec(field ?? '')
  return match ? Number(match[1]) : undefined
}
/** The maximum HP a line gives, after its HP: a Dynamax doubles it, its end halves it back. */
const maxHpOf = (field: string | undefined): number | undefined => {
  const match = /^\d+\/(\d+)/.exec(field ?? '')
  return match ? Number(match[1]) : undefined
}

/** A line of the log: its kind, its arguments, and its tags ("[from] item: Leftovers", "[of] <id>", "[silent]"). */
interface Line {
  kind: string
  args: string[]
  tags: Record<string, string>
}

function lineOf(text: string): Line {
  const [, kind = '', ...args] = text.split('|')
  const tags: Record<string, string> = {}
  for (let last = args.at(-1); last?.startsWith('[') && last.indexOf(']') > 0; last = args.at(-1)) {
    const close = last.indexOf(']')
    // A tag without a value is still there.
    tags[last.slice(1, close)] = last.slice(close + 1).trim() || '.'
    args.pop()
  }
  return { kind, args, tags }
}

/** The engine still writes some lines in an older shape: each is read as the line it stands for. */
function modern(line: Line): Line {
  const { kind, args, tags } = line
  const [pokemon = '', effect = '', third = '', fourth = ''] = args
  const id = idOf(effect)
  const alias = SAID_AS[id]
  if (alias && (kind === '-activate' || kind === '-singleturn')) return modern({ kind, args: [pokemon, alias, ...args.slice(2)], tags })
  switch (kind) {
    case '-activate': {
      if (tags.item || tags.move || tags.number || tags.ability) return line
      const target = tags.of
      if (tags.block) return { kind: '-fail', args: [pokemon], tags }
      if (id === 'wonderguard') return { kind: '-immune', args: [pokemon], tags: { from: 'ability: Wonder Guard' } }
      if (BLOCKS.has(id)) return target ? { kind: '-block', args: [target, effect, third], tags: { ...tags, of: pokemon } } : { kind: '-block', args: [pokemon, effect, third], tags }
      if (id === 'charge') return { kind: '-singlemove', args: [pokemon, effect], tags: target ? { of: target } : {} }
      if (HOLDS.has(id)) return { kind: '-start', args: [pokemon, effect], tags: target ? { of: target } : {} }
      if (id === 'fairylock') return { kind: '-fieldactivate', args: [effect], tags: {} }
      const more: Record<string, string> = {}
      if (id === 'symbiosis' || id === 'poltergeist') more.item = third
      else if (id === 'magnitude') more.number = third
      else if (['skillswap', 'mummy', 'lingeringaroma', 'wanderingspirit'].includes(id)) Object.assign(more, { ability: third, ability2: fourth })
      else if (['eeriespell', 'spite', 'grudge', 'forewarn', 'sketch', 'leppaberry'].includes(id)) Object.assign(more, { move: third, number: fourth })
      return { kind, args: [pokemon, effect, target ?? ''], tags: { ...tags, ...more } }
    }
    case '-fail':
      if (tags.from === 'ability: Flower Veil') return { kind: '-block', args: [tags.of ?? '', 'ability: Flower Veil'], tags: { of: pokemon } }
      if (effect === 'unboost' && third) return { kind, args: [pokemon, effect, STAT_IDS[third] ?? idOf(third)], tags }
      return line
    case '-start':
      return tags.from === 'Protean' || tags.from === 'Color Change' ? { ...line, tags: { ...tags, from: `ability: ${tags.from}` } } : line
    case 'move':
      return tags.from === 'Magic Bounce' ? { ...line, tags: { ...tags, from: 'ability: Magic Bounce' } } : line
    case 'cant':
      return ABILITIES_THAT_STOP_A_MOVE.has(effect) ? { kind: '-block', args: [pokemon, effect, third, tags.of ?? ''], tags: {} } : line
    case '-heal': {
      if (!ABILITIES_THAT_ABSORB.has(idOf(tags.from))) return line
      const rest = { ...tags }
      delete rest.of
      return { ...line, tags: rest }
    }
    case '-restoreboost':
      return { ...line, kind: '-clearnegativeboost' }
    case '-nothing':
      return { kind: '-activate', args: ['', 'move: Splash', ''], tags }
    default:
      return line
  }
}

/** An Ability that shows itself, and whose it is. */
interface Shown {
  ability: string
  holder: string
}

/** What a line says: the Abilities it shows first, then the first of these messages that the games have a sentence for. */
interface Told {
  abilities: Shown[]
  tries: Said[]
}

type Gaps = Omit<Said, 'key'>
type Team = 'party' | 'foes'

/** What the line-by-line reading needs to know of the round around a line. */
interface Around {
  /** How many Pokémon the last move was aimed at: with several, a result says on whom. */
  targets: number
  /** Whose team a Pokémon is in, for a player: "your team" or "the opposing team". */
  teamOf: (id: string) => Team | undefined
  /** The Berry a Pokémon ate on the line just before, if it did. */
  eatenBy: (id: string) => string | undefined
}

/** The Ability an effect is, shown as its holder's: nothing for an effect that is not an Ability. */
const shown = (effect: string | undefined, holder: string | undefined): Shown[] => (effect?.startsWith('ability:') && holder ? [{ ability: idOf(effect), holder }] : [])

/** The messages to try for one kind of message: each effect's own, in order, then the one that is said of any effect. */
function tries(template: string, effects: readonly (string | undefined)[], gaps: Gaps, orOfAny = true): Said[] {
  const own = effects.flatMap((effect) => (effect ? [{ key: `${template}.${idOf(effect)}`, ...gaps }] : []))
  return orOfAny ? [...own, { key: template, ...gaps }] : own
}

/** A message said of a whole team: the games word it once for the player's own and once for the other. */
const ofTeam = (template: string, effect: string, team: Team | undefined): Said[] => (team ? [{ key: `${template}.${effect}.${team}` }] : [])

/** What one line of the log says. Nothing for a kind of line that is not told here. */
function messagesOf({ kind, args, tags }: Line, around: Around): Told | undefined {
  const [pokemon = '', second = '', third = '', fourth = ''] = args
  const { from, of } = tags
  const fromAbility = shown(from, of || pokemon)
  const about: Gaps = { pokemon: [pokemon] }

  switch (kind) {
    case 'move':
      // The one a move is aimed at is named by the sentence of a move sent back: it is the one who first used it.
      return { abilities: fromAbility, tries: tries('move', [from], { ...about, move: idOf(second), target: third || undefined }) }

    case 'cant': {
      const gaps = { ...about, move: third ? idOf(third) : undefined }
      return { abilities: shown(second, of || pokemon), tries: [...tries('cant', [second], gaps, false), { key: third ? 'cant' : 'cantNoMove', ...gaps }] }
    }

    case '-start': {
      const id = idOf(second)
      const own = shown(second, pokemon)
      const abilities = own.length > 0 ? own : fromAbility
      if (id === 'typechange') return { abilities, tries: tries('typeChange', [from], { ...about, type: oneType(third), source: of }) }
      if (id === 'typeadd') return { abilities, tries: tries('typeAdd', [from], { ...about, type: oneType(third) }) }
      if (id.startsWith('stockpile')) return { abilities, tries: tries('start', ['stockpile'], { ...about, number: Number(id.slice(9)) }, false) }
      if (id.startsWith('perish')) return { abilities, tries: tries('activate', ['perishsong'], { ...about, number: Number(id.slice(6)) }, false) }
      // The last of these that applies is the one said.
      let template = 'start'
      if (tags.already) template = 'alreadyStarted'
      if (tags.fatigue) template = 'startFromFatigue'
      if (tags.damage) template = 'activate'
      if (tags.block) template = 'block'
      if (tags.upkeep) template = 'upkeep'
      if (template === 'start' && itemOf(from)) template = 'startFromItem'
      return { abilities, tries: tries(template, [from, second], { ...about, source: of, move: third ? idOf(third) : undefined, item: itemOf(from) }) }
    }

    case '-end': {
      const id = idOf(second)
      const own = shown(second, pokemon)
      const abilities = own.length > 0 ? own : fromAbility
      // An attack foreseen earlier lands: the one it lands on is named.
      if (id === 'doomdesire' || id === 'futuresight') return { abilities, tries: tries('activate', [second], { target: pokemon, move: id }, false) }
      const item = itemOf(from) ?? around.eatenBy(pokemon)
      const gaps = { ...about, source: of, item, move: id }
      // "X was freed from <move>" is the games' sentence for a move that held a Pokémon: it is not said of everything that ends.
      return { abilities, tries: [...(item ? tries('endFromItem', [second], gaps, false) : []), ...tries('end', [second], gaps, tags.partiallytrapped !== undefined)] }
    }

    case '-ability': {
      const id = idOf(second)
      // The Ability a Pokémon had before a change is not shown: the sentence that follows says what it has now.
      const abilities = [{ ability: id, holder: pokemon }]
      if (tags.fail) return { abilities, tries: tries('block', [from], {}, false) }
      if (from) return { abilities: [...shown(from, pokemon), ...abilities], tries: tries('changeAbility', [from], { ...about, ability: id, source: of }) }
      // Unnerve is said of the team that faces it.
      if (id === 'unnerve') return { abilities, tries: ofTeam('start', id, { party: 'foes' as const, foes: 'party' as const }[around.teamOf(pokemon) ?? 'foes']) }
      return { abilities, tries: tries(id === 'anticipation' || id === 'sturdy' ? 'activate' : 'start', [second], about, false) }
    }

    case '-endability':
      return second ? { abilities: [{ ability: idOf(second), holder: pokemon }], tries: [] } : { abilities: fromAbility, tries: tries('start', ['gastroacid'], about, false) }

    case '-item': {
      const id = idOf(from)
      const gaps = { ...about, item: idOf(second), source: of }
      // Magician and Pickpocket write who the item was taken from where the other lines write who caused them.
      const abilities = shown(from, id === 'magician' || id === 'pickpocket' ? pokemon : of || pokemon)
      if (TAKES_AN_ITEM.has(id)) return { abilities, tries: tries('takeItem', [from], gaps) }
      if (id === 'frisk') return { abilities, tries: tries(of && of !== pokemon ? 'activate' : 'activateNoTarget', ['frisk'], { pokemon: [of ?? ''], item: gaps.item, target: pokemon }, false) }
      return { abilities, tries: from ? tries('addItem', [from], gaps) : tries('start', [second], gaps, false) }
    }

    case '-enditem': {
      const id = idOf(from)
      const gaps = { ...about, item: idOf(second), source: of, target: of, move: tags.move ? idOf(tags.move) : undefined }
      if (tags.eat) return { abilities: fromAbility, tries: tries('eatItem', [from], gaps) }
      if (id === 'gem') return { abilities: fromAbility, tries: tries('useGem', [second], gaps) }
      if (id === 'stealeat') return { abilities: fromAbility, tries: tries('removeItem', ['bugbite'], gaps, false) }
      if (from) return { abilities: fromAbility, tries: tries('removeItem', [from], gaps) }
      if (tags.weaken) return { abilities: fromAbility, tries: [{ key: 'activateWeaken', ...gaps }] }
      return { abilities: fromAbility, tries: [...tries('end', [second], gaps, false), { key: 'activateItem', ...gaps }] }
    }

    case '-status': {
      const item = itemOf(from)
      const gaps = { ...about, item }
      return {
        abilities: fromAbility,
        tries: [...(item ? tries('startFromItem', [second], gaps, false) : []), ...(idOf(from) === 'rest' ? tries('startFromRest', [second], gaps, false) : []), ...tries('start', [second], gaps, false)],
      }
    }

    case '-curestatus': {
      if (idOf(from) === 'naturalcure') return { abilities: [], tries: tries('activate', [from], about, false) }
      const item = itemOf(from) ?? around.eatenBy(pokemon)
      const gaps = { ...about, item, move: tags.thaw ? idOf(from) : undefined }
      return { abilities: fromAbility, tries: [...(item ? tries('endFromItem', [second], gaps, false) : []), ...(tags.thaw ? tries('endFromMove', [second], gaps, false) : []), ...tries('end', [second], gaps, false)] }
    }

    case '-cureteam':
      return { abilities: [], tries: tries('activate', [from], {}, false) }

    case '-singleturn':
    case '-singlemove': {
      const id = idOf(second)
      const own = shown(second, of || pokemon)
      const abilities = own.length > 0 ? own : fromAbility
      if (id === 'instruct') return { abilities, tries: tries('activate', [second], { pokemon: [of ?? ''], target: pokemon }, false) }
      return { abilities, tries: [...tries('start', [second], { ...about, source: of }, false), ...ofTeam('start', id, around.teamOf(pokemon))] }
    }

    case '-sidestart':
    case '-sideend':
      // The side is named "p1: players" or "p2: enemies": a player reads theirs as "your team".
      return { abilities: [], tries: ofTeam(kind === '-sidestart' ? 'start' : 'end', idOf(second), pokemon.startsWith('p1') ? 'party' : 'foes') }

    case '-fieldstart':
    case '-fieldactivate': {
      // Here the line's first argument is what holds over the field.
      const template = kind === '-fieldstart' || idOf(pokemon) === 'perishsong' ? 'start' : 'activate'
      return { abilities: shown(from, of), tries: tries(template, [pokemon], { pokemon: [of ?? ''] }, false) }
    }

    case '-fieldend':
      return { abilities: [], tries: tries('end', [pokemon], {}, false) }

    case '-sethp':
      return { abilities: [], tries: tries('activate', [from], {}, false) }

    case '-activate': {
      const id = idOf(second)
      // Aimed at the one the line names, at the one it came from, or at nobody but the Pokémon itself.
      const target = third || of || pokemon
      const abilities = shown(second, pokemon)
      if (id === 'lockon' || id === 'mindreader') return { abilities, tries: tries('start', [second], { pokemon: [of ?? ''], source: pokemon }, false) }
      const number = tags.number === undefined ? undefined : Number(tags.number)
      const gaps = { ...about, target, source: of, move: tags.move ? idOf(tags.move) : undefined, number, item: tags.item ? idOf(tags.item) : itemOf(second) }
      // Two Pokémon that traded Abilities each show the one they now have.
      const traded = [...shown(tags.ability && `ability: ${tags.ability}`, pokemon), ...shown(tags.ability2 && `ability: ${tags.ability2}`, target)]
      // Mummy's own sentence is of the Ability it gives: said of the one that touched it, whose Ability it now is.
      if (id === 'mummy') return { abilities, tries: tries('changeAbility', [second], gaps, false) }
      const magnitude = id === 'magnitude' && number !== undefined ? [{ key: `activate.magnitude.${number}` }] : []
      return { abilities: [...abilities, ...traded], tries: [...magnitude, ...tries(id === 'forewarn' && pokemon === target ? 'activateNoTarget' : 'activate', [second], gaps, false)] }
    }

    case '-prepare':
      return { abilities: [], tries: tries('prepare', [second], { ...about, target: third }, false) }

    case '-damage': {
      const id = idOf(from)
      const item = itemOf(from)
      const gaps = { ...about, item, source: of, move: id }
      return {
        abilities: fromAbility,
        tries: [
          ...tries('damage', [from], gaps, false),
          ...(item ? [{ key: of ? 'damageFromPokemon' : 'damageFromItem', ...gaps }] : []),
          ...(tags.partiallytrapped || id === 'bind' || id === 'wrap' ? [{ key: 'damageFromPartialTrapping', ...gaps }] : []),
        ],
      }
    }

    case '-heal': {
      const item = itemOf(from)
      const gaps = { ...about, source: of, item }
      return { abilities: fromAbility, tries: [...tries('heal', [from], gaps, false), ...(item ? [{ key: 'healFromItem', ...gaps }] : []), { key: 'heal', ...gaps }] }
    }

    case '-boost':
    case '-unboost': {
      if (!STATS.has(second)) return { abilities: fromAbility, tries: [] }
      const up = kind === '-boost'
      const stages = Math.min(3, Number(third) || 0)
      const gaps = { ...about, item: itemOf(from) }
      const amount = stages === 0 ? (up ? 'max' : 'min') : up ? stages : -stages
      return { abilities: fromAbility, tries: [...(up && stages > 0 && gaps.item ? [{ key: `boostFromItem.${second}.${stages}`, ...gaps }] : []), { key: `boost.${second}.${amount}`, ...gaps }] }
    }

    case '-setboost':
      return { abilities: shown(from, of || pokemon), tries: tries('boost', [from], about, false) }

    case '-swapboost': {
      const id = idOf(from)
      return { abilities: fromAbility, tries: tries(id === 'guardswap' ? 'swapDefensiveBoost' : id === 'powerswap' ? 'swapOffensiveBoost' : 'swapBoost', [from], { ...about, target: second }) }
    }

    case '-copyboost':
      return { abilities: fromAbility, tries: tries('copyBoost', [from], { ...about, target: second }) }

    case '-clearboost':
    case '-clearpositiveboost':
    case '-clearnegativeboost':
      return { abilities: fromAbility, tries: tries('clearBoost', [from], { ...about, source: second }) }

    case '-invertboost':
      return { abilities: fromAbility, tries: tries('invertBoost', [from], about) }

    case '-clearallboost':
      return { abilities: [], tries: tries('clearAllBoost', [from], {}) }

    case '-crit':
      return { abilities: [], tries: [{ key: around.targets > 1 ? 'critSpread' : 'crit', ...about }] }
    case '-supereffective':
      return { abilities: [], tries: [{ key: around.targets > 1 ? 'superEffectiveSpread' : 'superEffective', ...about }] }
    case '-resisted':
      return { abilities: [], tries: [{ key: around.targets > 1 ? 'resistedSpread' : 'resisted', ...about }] }

    case '-block':
      return { abilities: shown(second, of || pokemon), tries: tries('block', [second], { ...about, source: fourth || of, move: third ? idOf(third) : undefined, item: itemOf(second) }, false) }

    case '-fail': {
      const id = idOf(second)
      const blocker = idOf(from)
      let block = 'block'
      if ((blocker === 'desolateland' || blocker === 'primordialsea') && !WEATHER_MOVES.has(id)) block = 'blockMove'
      else if (blocker === 'uproar' && tags.msg) block = 'blockSelf'
      const blocked = tries(block, [from], about, false)
      if (id === 'unboost') return { abilities: fromAbility, tries: [...blocked, ...(third ? [{ key: `fail.unboost.${third}`, ...about }] : []), { key: 'fail.unboost', ...about }] }
      let template = 'fail'
      if (ALREADY.has(id)) template = 'alreadyStarted'
      if (tags.heavy) template = 'failTooHeavy'
      if (tags.weak) template = 'fail'
      if (tags.forme) template = 'failWrongForme'
      return { abilities: fromAbility, tries: [...blocked, ...tries(template, [id], about, false), { key: 'fail' }] }
    }

    case '-immune':
      return { abilities: fromAbility, tries: [...tries('block', [from], about, false), ...tries(!pokemon ? 'immuneNoPokemon' : tags.ohko ? 'immuneOHKO' : 'immune', [from], about)] }

    case '-miss':
      // The one who was aimed at avoided it; a move that simply missed has no sentence in the games.
      return { abilities: shown(from, of || second), tries: second ? [{ key: 'miss', pokemon: [second] }] : [] }

    case '-ohko':
      return { abilities: [], tries: [{ key: 'ohko' }] }

    case '-notarget':
      return { abilities: [], tries: [{ key: 'noTarget' }, { key: 'fail' }] }

    case '-hitcount':
      return { abilities: [], tries: [{ key: 'hitCount', number: Number(second) }] }

    case '-waiting':
      return { abilities: [], tries: tries('activate', ['waterpledge'], { ...about, target: second }, false) }

    case '-transform':
      return { abilities: shown(from, pokemon), tries: tries('transform', ['transform'], { ...about, target: second }, false) }

    case '-formechange':
    case 'detailschange': {
      // Said in its Ability's own words where the games have them; otherwise that it transformed, when the engine asks for it to be said.
      const own = FORM_WORDS[formOf(second)]
      return { abilities: fromAbility, tries: [...(own ? [{ key: `${own.message}.${own.ability}`, ...about }] : []), ...(tags.msg ? [{ key: 'transform', ...about }] : [])] }
    }

    default:
      return undefined
  }
}

/** What a sentence names: `{pokemon0}`, `{source}`, `{move}`, and the same with the forms a text takes, `{number:time|times}`. */
const NAMED = /\{(pokemon\d+|source|target|move|item|ability|type|number)[:}]/g

/** What fills a gap of a sentence: an id, or a number. Nothing when the step does not have it. */
function given(said: Said, gap: string): string | number | undefined {
  if (gap.startsWith('pokemon')) return said.pokemon?.[Number(gap.slice('pokemon'.length))] || undefined
  if (gap === 'number') return said.number !== undefined && Number.isFinite(said.number) ? said.number : undefined
  if (gap === 'source' || gap === 'target' || gap === 'move' || gap === 'item' || gap === 'ability' || gap === 'type') return said[gap] || undefined
  return undefined
}

/** Whether a message has everything its sentence names. */
const fills = (said: Said, template: string): boolean => [...template.matchAll(NAMED)].every(([, gap = '']) => given(said, gap) !== undefined)

/** How a Pokémon's HP or status stands after a line that changes them. */
function changeOf({ kind, args: [pokemon = '', second = ''] }: Line): Step['change'] {
  if (kind === '-damage' || kind === '-heal' || kind === '-sethp') {
    const hp = hpOf(second)
    const maxHp = maxHpOf(second)
    return hp === undefined ? undefined : { id: pokemon, hp, ...(maxHp !== undefined ? { maxHp } : {}) }
  }
  if (kind === '-formechange' || kind === 'detailschange') return { id: pokemon, species: formOf(second) }
  if (kind === '-status' && STATUSES.has(second)) return { id: pokemon, status: second }
  if (kind === '-curestatus' && STATUSES.has(second)) return { id: pokemon, status: '' }
  return undefined
}

/** A weather's and a terrain's own animation, by the engine's id (Essentials' 015_BattleWeather.rb and 016_BattleTerrain.rb). */
const FIELD_COMMON: Record<string, string> = {
  raindance: 'Rain', sunnyday: 'Sun', sandstorm: 'Sandstorm', hail: 'Hail', snow: 'Snow', snowscape: 'Snow',
  desolateland: 'HarshSun', primordialsea: 'HeavyRain', deltastream: 'StrongWinds',
  electricterrain: 'ElectricTerrain', grassyterrain: 'GrassyTerrain', mistyterrain: 'MistyTerrain', psychicterrain: 'PsychicTerrain',
}
const TERRAINS = new Set(['electricterrain', 'grassyterrain', 'mistyterrain', 'psychicterrain'])

/** A status's own animation, by the engine's word for it. */
const STATUS_COMMON: Record<string, string> = { brn: 'Burn', par: 'Paralysis', slp: 'Sleep', psn: 'Poison', tox: 'Toxic', frz: 'Frozen' }
/** A hold's own animation, each turn it hurts. */
const HOLD_COMMON: Record<string, string> = {
  wrap: 'Wrap', bind: 'Bind', firespin: 'FireSpin', whirlpool: 'Whirlpool', sandtomb: 'SandTomb', clamp: 'Clamp',
  magmastorm: 'MagmaStorm', infestation: 'Infestation', snaptrap: 'SnapTrap', thundercage: 'ThunderCage',
}
/** A shield's own animation as it blocks; one the fan project does not draw apart plays Protect's. */
const SHIELD_COMMON: Record<string, string> = {
  protect: 'Protect', detect: 'Protect', kingsshield: 'KingsShield', spikyshield: 'SpikyShield', banefulbunker: 'BanefulBunker',
  obstruct: 'Obstruct', silktrap: 'Protect', burningbulwark: 'Protect', quickguard: 'QuickGuard', wideguard: 'WideGuard', craftyshield: 'CraftyShield', matblock: 'Protect',
}

/** The shared animation a line plays, where Essentials plays one (its 011_Battle scripts, v21.1). */
function commonOf({ kind, args, tags }: Line, at: number, lastStat: { who: string; up: boolean; at: number } | undefined): CommonAnimation | undefined {
  const [who = '', second = '', third = ''] = args
  const effect = (text: string | undefined): string => idOf((text ?? '').replace(/^(move|ability|item): /, ''))
  const on = (name: string | undefined, target?: string): CommonAnimation | undefined => (name ? { kind: 'common', name, user: who, ...(target ? { target } : {}) } : undefined)
  switch (kind) {
    case '-status':
      return on(STATUS_COMMON[second])
    case 'cant':
      // A status that holds a Pokémon back plays again as it does.
      return on(STATUS_COMMON[second])
    case '-damage': {
      const from = effect(tags.from)
      if (STATUS_COMMON[from]) return on(STATUS_COMMON[from])
      if (HOLD_COMMON[from]) return on(HOLD_COMMON[from])
      if (from === 'leechseed') return tags.of ? { kind: 'common', name: 'LeechSeed', user: tags.of, target: who } : on('LeechSeed')
      if (from === 'curse') return on('Curse')
      if (from === 'saltcure') return on('SaltCure')
      return undefined
    }
    case '-start':
    case '-activate':
    case '-block': {
      const name = effect(second)
      if (kind !== '-block' && name === 'confusion') return on('Confusion')
      if (kind !== '-block' && name === 'attract') return on('Attract')
      // The engine names every protecting shield "Protect": King's Shield and its kin play Protect's.
      if (kind !== '-start' && SHIELD_COMMON[name]) return on(SHIELD_COMMON[name])
      return undefined
    }
    case '-boost':
    case '-unboost': {
      const up = kind === '-boost'
      // A move or an Ability that changes several stats at once plays it once.
      if (lastStat && lastStat.who === who && lastStat.up === up && lastStat.at === at - 1) return undefined
      return Number(third) === 0 ? undefined : on(up ? 'StatUp' : 'StatDown')
    }
    case '-heal':
      return on('HealthUp')
    case '-enditem':
      return tags.eat !== undefined ? on('EatBerry') : undefined
    default:
      return undefined
  }
}

/**
 * The steps of a round. `official` gives the games' sentence for a message, by
 * its name, when they have one: of the messages a line could say, the first
 * that has a sentence, and everything that sentence names, is the one said.
 * Without `official`, every message is taken to have its sentence.
 */
export function roundScript(played: Pick<Played, 'log' | 'events'> & Partial<Pick<Played, 'before' | 'weather' | 'terrain'>>, official?: (key: string) => string | undefined): RoundScript {
  const steps: Step[] = []
  const unknown: string[] = []
  const teams = new Map((played.before ?? []).map((combatant): [string, Team] => [combatant.id, combatant.side === 'players' ? 'party' : 'foes']))
  const sayable = (said: Said): boolean => {
    const template = official ? official(said.key) : ''
    return template !== undefined && fills(said, template)
  }
  let targets = 1
  /** Who stands behind a doll, as the lines so far leave it. */
  const dolls = new Set((played.before ?? []).filter((combatant) => combatant.volatiles.includes('substitute')).map((combatant) => combatant.id))
  /** The one whose doll was just made: the HP it costs comes next, and is no hit (decision 471). */
  let dollCost: string | undefined
  /** The move being played: its later hits are each its own animation. */
  let playing: { move: string; user: string; targets: number; hits: Map<string, number>; animation?: MoveAnimation } | undefined
  /** An animation the engine names on a line of its own (`-anim`): played at the hit that follows. */
  let pending: MoveAnimation | undefined
  /** The last stat change animated, by its Pokémon and its way: a move raising several stats plays it once (Essentials). */
  let lastStat: { who: string; up: boolean; at: number } | undefined
  /** The weather as the lines so far leave it: its end names it. */
  let weather = played.weather
  /** The terrain as the lines so far leave it: a round's end plays it again. */
  let terrain = played.terrain
  let eaten: { pokemon: string; item: string } | undefined
  /** The Ability shown last and the line that showed it: an Ability that does several things in a row shows itself once. */
  let lastShown: (Shown & { at: number }) | undefined
  /** The Pokémon whose Dynamax began or ended on the line just before: its HP follow, and are no healing. */
  let resized: string | undefined
  /** Who still passes for whom (Illusion): each step is told with the disguises that hold when it is. */
  const masks = new Map((played.before ?? []).flatMap((combatant): [string, string][] => (combatant.disguisedAs ? [[combatant.id, combatant.disguisedAs]] : [])))
  const tell = (step: Step): void => {
    // A disguise does not outlast its Pokémon's fall, of which the engine writes no line of its own.
    const fell = step.change && (step.change.downed === true || step.change.dead === true) && masks.delete(step.change.id)
    const told = fell && step.change ? { ...step, change: { ...step.change, revealed: true as const } } : step
    steps.push(masks.size > 0 ? { ...told, masks: Object.fromEntries(masks) } : told)
  }

  played.log.forEach((text, at) => {
    const line = modern(lineOf(text))
    const { kind, args, tags } = line
    const [first = '', second = '', third = ''] = args
    // A line about the field, a side or the weather names it where the others name a Pokémon.
    const who = kind.startsWith('-field') || kind.startsWith('-side') || kind === '-weather' ? '' : first
    const ate = eaten
    eaten = kind === '-enditem' && tags.eat ? { pokemon: who, item: idOf(second) } : undefined
    if (kind === 'denborn') {
      for (const step of ownSteps(args)) tell(step)
      return
    }
    // A form an item brings (Mega Evolution, Primal Reversion, Ultra Burst): the engine writes the form, its HP if they
    // changed, then how it came.
    const after = played.log.slice(at + 1).map(lineOf).find((next) => !(next.kind === '-heal' && next.tags.silent !== undefined))
    const takenBy = TAKEN_BY_ITEM[after?.kind ?? '']
    if (kind === 'detailschange' && takenBy) {
      const [before, after] = transformAnimations(takenBy.by, formOf(second))
      tell({ show: [who], animation: { kind: 'common', name: before, user: who } })
      tell({ show: [who], change: { id: who, species: formOf(second) }, animation: { kind: 'common', name: after, user: who } })
      return
    }
    if (TAKEN_BY_ITEM[kind]) {
      tell({ said: { key: TAKEN_BY_ITEM[kind].said, pokemon: [who] }, show: [who] })
      return
    }
    // A Dynamax: the Pokémon grows or comes back to its size, and its HP with it on the line that follows.
    if ((kind === '-start' || kind === '-end') && idOf(second) === 'dynamax') {
      resized = who
      const starts = kind === '-start'
      // One that falls Dynamaxed comes back to its size first, with nothing said: its fall is.
      const falls = hpOf(lineOf(played.log[at + 1] ?? '').args[1]) === 0
      const key = starts ? (third === 'Gmax' ? 'own.gigantamaxed' : 'own.dynamaxed') : falls ? undefined : 'own.dynamaxEnded'
      tell({ ...(key ? { said: { key, pokemon: [who] } } : {}), show: [who], change: { id: who, dynamax: starts ? { gigantamax: third === 'Gmax' } : null } })
      return
    }
    const resizing = resized === who && kind === '-heal'
    resized = undefined
    // The engine's word that a disguise is gone (Illusion): from this step on the Pokémon is shown as itself.
    if (kind === 'replace') {
      if (masks.delete(who)) tell({ show: [who], change: { id: who, revealed: true } })
      return
    }
    if (kind === 'move') targets = tags.spread?.split(',').length ?? 1
    const paying = dollCost
    dollCost = undefined
    let animation: StepAnimation | undefined
    if (kind === 'move') {
      const aimed = third && third !== who ? third : undefined
      // Not played: a turn that only charges (its own line says so), a move that missed every target, or found none (Essentials' rules).
      const still = tags.still !== undefined || tags.miss !== undefined || tags.notarget !== undefined
      playing = still ? undefined : { move: idOf(second), user: who, targets, hits: new Map() }
      if (playing) {
        animation = { kind: 'move', move: playing.move, user: who, target: aimed, targets, hit: 0, ...(dolls.has(who) ? { behindDoll: true as const } : {}), ...(weather ? { facts: { weather } } : {}) }
        playing.animation = animation
      }
      pending = undefined
    } else if (kind === '-prepare') {
      animation = { kind: 'move', move: idOf(second), user: who, target: third || undefined, targets: 1, hit: 0, charging: true, ...(dolls.has(who) ? { behindDoll: true as const } : {}) }
    } else if (kind === '-anim') {
      // Dragon Darts' second hit, a move charged at once: played at the hit that follows, counted as a later hit when the move already played.
      const moveId = idOf(second)
      const hit = playing?.move === moveId ? Math.max(0, ...playing.hits.values()) : 0
      pending = { kind: 'move', move: moveId, user: who, target: third || undefined, targets: 1, hit }
      playing ??= { move: moveId, user: who, targets: 1, hits: new Map() }
    } else if (kind === '-damage' && !tags.from && playing) {
      const count = (playing.hits.get(who) ?? 0) + 1
      playing.hits.set(who, count)
      if (pending) {
        animation = { ...pending, target: pending.target ?? who }
        pending = undefined
      } else if (count > 1) animation = { kind: 'move', move: playing.move, user: playing.user, target: who, targets: 1, hit: count - 1 }
    } else if (kind === 'upkeep' || kind === 'turn') {
      playing = undefined
      pending = undefined
      // A terrain plays again at each round's end while it lasts, as Essentials does (decision 473); the engine writes no line for it.
      const lasting = kind === 'upkeep' && terrain ? FIELD_COMMON[terrain] : undefined
      if (lasting) tell({ show: [], animation: { kind: 'field', name: lasting } })
    }
    let field: FieldChange | undefined
    if (kind === '-fieldstart' || kind === '-fieldend') {
      const effect = idOf(first.replace(/^move: /, ''))
      if (TERRAINS.has(effect)) {
        field = { terrain: kind === '-fieldstart' ? effect : null }
        terrain = kind === '-fieldstart' ? effect : undefined
        const comes = kind === '-fieldstart' ? FIELD_COMMON[effect] : undefined
        if (comes) animation = { kind: 'field', name: comes }
      }
    }
    // A shared animation, where Essentials plays one (decision 465); none for the HP a Dynamax doubles or gives back.
    if (!animation && !resizing) {
      const shared = commonOf(line, at, lastStat)
      if (shared) {
        animation = shared
        if (shared.name === 'StatUp' || shared.name === 'StatDown') lastStat = { who: shared.user, up: shared.name === 'StatUp', at }
      }
    }
    // What the move's turn did, read as its lines come: the step it played on is already told, and learns it.
    const playedOn = playing?.animation
    if (playedOn) {
      const learn = (fact: keyof MoveTurnFacts): void => {
        playedOn.facts = { ...playedOn.facts, [fact]: true }
      }
      if (kind === '-heal' && who === playedOn.target && !tags.from) learn('healed')
      if (kind === '-sideend' && tags.from && idOf(tags.from.replace(/^move: /, '')) === playedOn.move) learn('brokeScreens')
      if (kind === '-activate' && idOf(second.replace(/^move: /, '')) === 'ficklebeam') learn('allOut')
      if (kind === '-fieldend' && idOf(first.replace(/^move: /, '')) === playedOn.move) learn('endedRoom')
    }
    let doll: Step['doll']
    if (kind === '-start' && idOf(second.replace(/^move: /, '')) === 'substitute') {
      dolls.add(who)
      dollCost = who
      doll = { id: who, stands: true }
    }
    if (kind === '-end' && idOf(second.replace(/^move: /, '')) === 'substitute') {
      dolls.delete(who)
      doll = { id: who, stands: false }
    }

    let told: Told | undefined
    if (kind === '-weather') {
      // The line's first argument is the weather: "none" when it ends, and a line each turn it lasts.
      const now = idOf(first)
      if (tags.upkeep) {
        weather = now
        // It plays again at each round's end while it lasts, as Essentials does (decision 473): a step of its own, with nothing said.
        const lasting = FIELD_COMMON[now]
        if (lasting) tell({ show: [], animation: { kind: 'field', name: lasting } })
        return
      }
      told = { abilities: shown(tags.from, tags.of), tries: now !== 'none' ? [{ key: `start.${now}` }] : weather ? [{ key: `end.${weather}` }] : [] }
      field = { weather: now === 'none' ? null : now }
      const comes = now === 'none' ? undefined : FIELD_COMMON[now]
      if (comes) animation = { kind: 'field', name: comes }
      weather = now === 'none' ? undefined : now
    } else {
      told = messagesOf(line, { targets, teamOf: (id) => teams.get(id), eatenBy: (id) => (ate?.pokemon === id ? ate.item : undefined) })
    }
    if (!told) {
      if (!SILENT.has(kind)) unknown.push(kind)
      return
    }

    // A line the engine marked silent changes what it changes and says nothing.
    const quiet = tags.silent !== undefined
    if (!quiet) {
      for (const { ability, holder } of told.abilities) {
        const again = lastShown?.ability === ability && lastShown.holder === holder && lastShown.at === at - 1
        const banner: Said = { key: 'ability', pokemon: [holder], ability }
        if (!again && sayable(banner)) tell({ said: banner, show: [holder] })
        lastShown = { ability, holder, at }
      }
    }
    const said = quiet ? undefined : told.tries.find(sayable)
    const change = changeOf(line)
    // The one acting lunges; a hit is shown by the sprite, damage from something else is said. The HP a doll costs is no
    // hit, and a doll that takes one blinks as Black and White's does (decision 471).
    const dollHit = kind === '-activate' && idOf(second.replace(/^move: /, '')) === 'substitute' && tags.damage !== undefined
    const motion = kind === 'move' ? { attack: who } : (kind === '-damage' && !tags.from && paying !== who) || dollHit ? { hit: who } : undefined
    if (!said && !change && !motion && !animation && !field && !doll) return
    const target = kind === 'move' && third && third !== who ? [third] : []
    const subject = said?.pokemon?.[0] || said?.target || said?.source || who
    tell({
      ...(said ? { said } : {}),
      show: kind === 'move' ? [who, ...target] : subject ? [subject] : [],
      ...(change ? { change } : {}),
      ...(motion ? { motion } : {}),
      ...(animation ? { animation } : {}),
      ...(field ? { field } : {}),
      ...(doll ? { doll } : {}),
    })
  })
  return { steps, unknown: [...new Set(unknown)] }
}

/** Denborn's own events (Agony, the Bag, WAIT), with the wording the owner approved (decision 86) under `own.…`. */
function ownSteps([event = '', a = '', b = '', c = '', d = '', e = '', f = '']: readonly string[]): Step[] {
  switch (event) {
    case 'downed':
      return [{ said: { key: 'own.downed', pokemon: [a] }, show: [a], change: { id: a, hp: 0, downed: true, stacks: Number(b), status: '' } }]
    case 'fainted':
      // An enemy that faints as in the games: the games' own sentence.
      return [{ said: { key: 'faint', pokemon: [a] }, show: [a], change: { id: a, hp: 0, dead: true, status: '' } }]
    case 'agonizing':
      return [{ said: { key: 'own.agonizing', pokemon: [a] }, show: [a], change: { id: a, stacks: Number(b) } }]
    case 'agonyhit':
      return [{ said: { key: 'own.hitWhileDown', pokemon: [a] }, show: [a], change: { id: a, stacks: Number(b) } }]
    case 'died':
      return [{ said: { key: 'own.died', pokemon: [a] }, show: [a], change: { id: a, downed: false, dead: true, stacks: 0, status: '' } }]
    case 'revived':
      // The downed and the dead come back alike (decision 172).
      return [{ said: { key: 'own.revived', pokemon: [a] }, show: [a], change: { id: a, hp: Number(b), downed: false, dead: false, stacks: 0 } }]
    case 'bag':
      if (d === 'used') return [{ said: { key: 'own.bagUsed', pokemon: [a, c], item: b }, show: [a, c], animation: { kind: 'common', name: 'UseItem', user: c } }]
      if (d === 'blocked') return [{ said: { key: 'own.bagBlocked', pokemon: [a], item: b }, show: [a] }]
      return [
        { said: { key: 'own.bagUsed', pokemon: [a, c], item: b }, show: [a, c] },
        { said: { key: 'own.bagNoEffect', pokemon: [c] }, show: [c] },
      ]
    case 'wait':
      return [{ said: { key: 'own.waited', pokemon: [a] }, show: [a] }]
    case 'overhp':
      // The HP above its maximum, as they come and go: its HP are shown with them.
      return [{ show: [], change: { id: a, overHp: Number(b) } }]
    case 'feature': {
      // A class's feature that acted (decision 628): its name in a band, then its sentence, which names its holder, then
      // the Pokémon it acted on, and has its number and the type of move it is about. What it changed is in the engine's
      // own lines that follow; a feature only named leaves the saying to them, in the games' words.
      const band: Step = { said: { key: FEATURE_BAND, pokemon: [a], feature: b }, show: [a] }
      if (e === 'named') return [band]
      const number = d === '' ? {} : { number: Number(d) }
      const type = f === '' ? {} : { type: f }
      return [band, { said: { key: `${FEATURE_SENTENCE}${b}`, pokemon: [a, c || a], ...number, ...type }, show: c && c !== a ? [a, c] : [a] }]
    }
    default:
      // PP given back: nothing is said.
      return []
  }
}

/**
 * The Ability named on the scene at a step of the playback (decision 165), or
 * the class's feature (decision 628): the one this step shows, or the one the
 * step before showed, which stays while what it did is said. A move announced
 * next is another matter: the band is gone by then.
 */
export function abilityShownAt(steps: readonly Step[], at: number): Said | undefined {
  const shows = (step: Step | undefined): Said | undefined => (isBand(step?.said) ? step?.said : undefined)
  const now = steps[at]
  // A step that only plays an animation (a round's end) does not stand between a band and what it did.
  let before = at - 1
  while (before >= 0 && isAnimationOnly(steps[before])) before -= 1
  return shows(now) ?? (now?.motion?.attack === undefined ? shows(steps[before]) : undefined)
}

/** A step that only plays an animation: nothing said, changed or moved. */
export function isAnimationOnly(step: Step | undefined): boolean {
  return step !== undefined && step.animation !== undefined && !step.said && !step.change && !step.motion && !step.field && !step.doll
}

/** The weather and the terrain once the first `count` steps have been played, from what the round began under. */
export function fieldAfter(played: Partial<Pick<Played, 'weather' | 'terrain'>>, steps: readonly Step[], count: number): LastingField {
  let lasting: LastingField = { weather: played.weather ? idOf(played.weather) : undefined, terrain: played.terrain ? idOf(played.terrain) : undefined }
  for (const step of steps.slice(0, count)) {
    if (step.field?.weather !== undefined) lasting = { ...lasting, weather: step.field.weather ?? undefined }
    if (step.field?.terrain !== undefined) lasting = { ...lasting, terrain: step.field.terrain ?? undefined }
  }
  return lasting
}

/** Who stands behind a doll once the first `count` steps have been played, from who did before the round. */
export function dollsAfter(before: readonly Combatant[], steps: readonly Step[], count: number): ReadonlySet<string> {
  const dolls = new Set(before.filter((combatant) => combatant.volatiles.includes('substitute')).map((combatant) => combatant.id))
  for (const step of steps.slice(0, count)) {
    if (step.doll?.stands) dolls.add(step.doll.id)
    else if (step.doll) dolls.delete(step.doll.id)
  }
  return dolls
}

/** Everyone as they stand once the first `count` steps have been played, from how they stood before the round. */
export function standingAfter(before: readonly Combatant[], steps: readonly Step[], count: number): Combatant[] {
  const now = new Map(before.map((combatant) => [combatant.id, combatant]))
  for (const step of steps.slice(0, count)) {
    const { change } = step
    const combatant = change ? now.get(change.id) : undefined
    if (!change || !combatant) continue
    const { id, revealed, dynamax, ...changes } = change
    const next: Combatant = { ...combatant, ...changes }
    if (revealed) delete next.disguisedAs
    if (next.overHp === 0) delete next.overHp
    // Its maximum HP as it grows is its own again as it shrinks; the HP lines that follow double them or give them back.
    if (dynamax === null) {
      if (combatant.dynamax) next.maxHp = combatant.dynamax.maxHp
      delete next.dynamax
    } else if (dynamax) next.dynamax = { ...(combatant.dynamax ?? { hp: combatant.hp, maxHp: combatant.maxHp }), gigantamax: dynamax.gigantamax }
    now.set(id, next)
  }
  return before.map((combatant) => now.get(combatant.id) ?? combatant)
}

export interface Telling {
  /** The games' own messages, by our name for each, in the app's language. */
  official: (key: string) => string | undefined
  /** Denborn's own messages, by name: each takes the names it speaks of, then an item's name, then its number. */
  own: Record<string, ((...names: string[]) => string) | undefined>
  nameOf: (id: string) => string
  moveName: (id: string) => string
  itemName: (id: string) => string
  abilityName: (id: string) => string
  /** The name of a class's feature. */
  featureName: (id: string) => string
  typeName: (id: string) => string
  /** The gender and number of an item's French name: m, f, mp or fp. */
  itemGrammar: (id: string) => string | undefined
}

/** French "de" and "le" before a name: elided before a vowel or an h. */
const elides = (name: string): boolean => /^[aeiouyhàâäéèêëîïôöùûüœ]/i.test(name)

/** The French articles the games put before an item's name, by what the name is: masculine, feminine, begun by a vowel, plural. */
const ARTICLES: Record<string, { m: string; f: string; vowel?: string; plural: string }> = {
  le: { m: 'le ', f: 'la ', vowel: 'l’', plural: 'les ' },
  Le: { m: 'Le ', f: 'La ', vowel: 'L’', plural: 'Les ' },
  un: { m: 'un ', f: 'une ', plural: 'des ' },
  au: { m: 'au ', f: 'à la ', vowel: 'à l’', plural: 'aux ' },
  du: { m: 'du ', f: 'de la ', vowel: 'de l’', plural: 'des ' },
}
/** The place of each gender and number among the forms a text takes: `{item:m|f|mp|fp}`. */
const GRAMMARS = ['m', 'f', 'mp', 'fp']

/** A gap of a sentence, with what stands before it (`{de}`, `{le}`) and the forms it chooses among (`{number:time|times}`). */
const GAP = /(?:\{(de|le|Le|un|au|du)\})?\{(pokemon\d+|source|target|move|item|ability|type|number)(?::([^}]*))?\}/g

/** A name with the French article that stands before it; nothing when the article needs a grammar that is not known. */
function withArticle(article: string, name: string, grammar: string | undefined): string | undefined {
  if (article === 'de') return elides(name) ? `d’${name}` : `de ${name}`
  const forms = ARTICLES[article]
  if (!forms || !grammar || !GRAMMARS.includes(grammar)) return undefined
  if (grammar.endsWith('p')) return forms.plural + name
  return ((elides(name) ? forms.vowel : undefined) ?? (grammar === 'f' ? forms.f : forms.m)) + name
}

/** What a step says, in words; nothing when no sentence is known for it, or when the sentence names something the step does not have. */
export function sentence(said: Said, telling: Telling): string | undefined {
  // A feature's band is worded as an Ability's, in the games' own words, with the feature's name where the Ability's is.
  if (said.key === FEATURE_BAND) return sentence({ ...said, key: 'ability', ability: said.feature }, { ...telling, abilityName: telling.featureName })
  if (said.key.startsWith('own.')) {
    const names = (said.pokemon ?? []).map(telling.nameOf)
    const own = telling.own[said.key.slice(4)]
    if (!own) return undefined
    // A feature's sentence takes its holder, the Pokémon it acted on, its number and the type it is about, each in its place.
    if (said.key.startsWith(FEATURE_SENTENCE)) return own(names[0] ?? '', names[1] ?? '', said.number === undefined ? '' : String(said.number), said.type ? telling.typeName(said.type) : '')
    return own(...names, ...(said.item ? [telling.itemName(said.item)] : []))
  }
  const template = telling.official(said.key)
  if (template === undefined) return undefined
  const nameOf = (gap: string, value: string): string => {
    if (gap === 'move') return telling.moveName(value)
    if (gap === 'item') return telling.itemName(value)
    if (gap === 'ability') return telling.abilityName(value)
    if (gap === 'type') return telling.typeName(value)
    return telling.nameOf(value)
  }
  /** The gaps the step has nothing for: with one, the sentence is not said. */
  const empty: string[] = []
  const text = template.replace(GAP, (_, article: string | undefined, gap: string, forms: string | undefined) => {
    const value = given(said, gap)
    const grammar = gap === 'item' && typeof value === 'string' ? telling.itemGrammar(value) : undefined
    let filled: string | undefined
    // One of several forms: by the number being one or more, or by the item's gender and number.
    if (forms !== undefined) filled = forms.split('|')[typeof value === 'number' ? (value === 1 ? 0 : 1) : GRAMMARS.indexOf(grammar ?? '')]
    else if (typeof value === 'number') filled = String(value)
    else if (value !== undefined) filled = article ? withArticle(article, nameOf(gap, value), grammar) : nameOf(gap, value)
    if (filled === undefined) empty.push(gap)
    return filled ?? ''
  })
  return empty.length > 0 ? undefined : text
}
