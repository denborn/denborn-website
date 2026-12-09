/**
 * The lists a class's condition and features are read from (decisions 636,
 * 641, 647, 648, 650 and 652).
 *
 * The game data knows a move's type, power and priority, not that it heals,
 * redirects or is a punch. Each list here is a rule of the game, the owner's,
 * and the one place that says it: a class's condition and the fight's engine
 * read the same one. The game data's generator checks that every id exists.
 */

/** Moves that heal or cure a Pokémon other than their user: drains and self-heals are not among them (decision 636). */
export const HEAL_OTHER_MOVES = ['healpulse', 'lifedew', 'floralhealing', 'junglehealing', 'lunarblessing', 'pollenpuff', 'present', 'wish', 'painsplit', 'grassyterrain', 'healbell', 'aromatherapy', 'purify'] as const

/** Abilities that heal or cure an ally (decision 636). */
export const HEAL_OTHER_ABILITIES = ['hospitality', 'healer'] as const

/** Moves that draw to their user what was aimed at another: Spotlight and Ally Switch are not among them (decision 641). */
export const REDIRECTING_MOVES = ['followme', 'ragepowder'] as const

/** Abilities that draw to their holder what was aimed at another (decision 641). */
export const REDIRECTING_ABILITIES = ['lightningrod', 'stormdrain'] as const

/** The screens: Safeguard and Mist are not screens (decision 647). */
export const SCREEN_MOVES = ['reflect', 'lightscreen', 'auroraveil'] as const

/** Every move of priority above 0 that is not a Status move, Bide left out (decision 650). */
export const PRIORITY_ATTACKS = [
  'accelerock',
  'aquajet',
  'bulletpunch',
  'extremespeed',
  'fakeout',
  'feint',
  'firstimpression',
  'iceshard',
  'jetpunch',
  'machpunch',
  'quickattack',
  'shadowsneak',
  'suckerpunch',
  'thunderclap',
  'upperhand',
  'vacuumwave',
  'watershuriken',
] as const

/** Moves of priority above 0 that are not Status moves and are no priority attack all the same, each ruled out by name (decision 650). */
export const PRIORITY_ATTACKS_LEFT_OUT = ['bide'] as const

/** Attacks that remove screens. Defog removes them too and is a Status move (decision 648). */
export const SCREEN_REMOVING_ATTACKS = ['brickbreak', 'psychicfangs', 'ragingbull', 'gmaxwindrage'] as const

/** The punch moves the games do not mark as punches: the owner's own additions (decision 652). */
export const PUNCH_MOVES_ADDED = ['suckerpunch'] as const

/** The moves the games mark as punches, those Iron Fist boosts, and Sucker Punch, which they do not (decision 652). */
export const PUNCH_MOVES = [
  'bulletpunch',
  'cometpunch',
  'dizzypunch',
  'doubleironbash',
  'drainpunch',
  'dynamicpunch',
  'firepunch',
  'focuspunch',
  'hammerarm',
  'headlongrush',
  'icehammer',
  'icepunch',
  'jetpunch',
  'machpunch',
  'megapunch',
  'meteormash',
  'plasmafists',
  'poweruppunch',
  'ragefist',
  'shadowpunch',
  'skyuppercut',
  'suckerpunch',
  'surgingstrikes',
  'thunderpunch',
  'wickedblow',
] as const
