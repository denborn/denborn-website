/**
 * The made-up pack of this folder's tests of forms (decision 389): the
 * progress pack's mouse with a form for life that evolves into the rat's, a
 * form of looks only, two forms it can be changed into (one a fusion with the
 * stone golem) and one a fight brings of its form, one an item gives and one a
 * move gives, and two looks of the rat a Sweet gives (decision 427). Nothing
 * here is a real Pokémon, form or item.
 */
import type { DataPack, Evolution } from '../data/types.ts'
import { progressPack } from './progress-pack.ts'

const mouse = progressPack.species.sparkmouse
const rat = progressPack.species.sparkrat
if (!mouse || !rat) throw new Error('The progress pack has no sparkmouse or sparkrat')

const byLevel = [{ need: 'level' as const, level: 20 }]
const named = (en: string) => ({ name: { en, fr: `${en} (fr)` }, formName: { en, fr: `${en} (fr)` } })
const drawn = (spriteFile: string, iconCell: number) => ({ sprite: 'gen5ani' as const, femaleSprite: false, spriteFile, iconCell })
/** The mouse's way into the rat's looks by the Sweet it spends. */
const bySweet: Evolution = { to: 'sparkrat', form: 'sparkratcream', needs: [{ need: 'anyItem', items: ['berrysweet', 'lovesweet'] }], looks: { berrysweet: 'sparkratcream', lovesweet: 'sparkratcreamlove' } }

export const formsPack: DataPack = {
  ...progressPack,
  species: { ...progressPack.species, sparkmouse: { ...mouse, evolutions: [...mouse.evolutions, bySweet] } },
  forms: {
    ...progressPack.forms,
    sparkmousenorth: {
      kind: 'life',
      id: 'sparkmousenorth',
      of: 'sparkmouse',
      num: mouse.num,
      ...named('Northern Sparkmouse'),
      ...drawn('sparkmouse-north', 1200),
      types: ['Ice'],
      baseStats: { hp: 60, atk: 40, def: 40, spa: 70, spd: 50, spe: 80 },
      abilities: ['chill', 'frost'],
      hiddenAbility: 'frost',
      genders: ['M', 'F'],
      baseExp: 70,
      learnset: [{ move: 'tackle', level: 1 }],
      earlierStages: [],
      evolutions: [{ to: 'sparkrat', form: 'sparkratnorth', needs: byLevel }],
    },
    sparkratnorth: {
      kind: 'life',
      id: 'sparkratnorth',
      of: 'sparkrat',
      num: rat.num,
      ...named('Northern Sparkrat'),
      ...drawn('sparkrat-north', 1201),
      types: ['Ice', 'Electric'],
      baseStats: { hp: 80, atk: 60, def: 60, spa: 95, spd: 70, spe: 100 },
      abilities: ['chill'],
      genders: ['M', 'F'],
      baseExp: 120,
      earlierStages: ['sparkmousenorth'],
      evolutions: [],
    },
    sparkmousespotted: { kind: 'looks', id: 'sparkmousespotted', of: 'sparkmouse', num: mouse.num, ...named('Spotted Sparkmouse'), ...drawn('sparkmouse-spotted', 1202), types: mouse.types, baseStats: mouse.baseStats, evolutions: mouse.evolutions },
    sparkmousewash: {
      kind: 'change',
      id: 'sparkmousewash',
      of: 'sparkmouse',
      from: 'sparkmouse',
      num: mouse.num,
      ...named('Wash Sparkmouse'),
      ...drawn('sparkmouse-wash', 1203),
      types: ['Electric', 'Water'],
      baseStats: { ...mouse.baseStats, hp: 50 },
      abilities: mouse.abilities,
      genders: mouse.genders,
      baseExp: mouse.baseExp,
      // It cannot know One Chance; the change teaches it Mega Bolt, and going back teaches One Chance.
      learnset: [
        { move: 'tackle', level: 1 },
        { move: 'spark', level: 10 },
      ],
      earlierStages: [],
      evolutions: [],
      taught: ['megabolt'],
      taughtBack: ['onechance'],
    },
    sparkmousefused: {
      kind: 'change',
      id: 'sparkmousefused',
      of: 'sparkmouse',
      from: 'sparkmouse',
      partners: ['stonegolem'],
      num: mouse.num,
      ...named('Fused Sparkmouse'),
      ...drawn('sparkmouse-fused', 1207),
      types: ['Electric', 'Rock'],
      baseStats: mouse.baseStats,
      abilities: ['sturdy', 'zap'],
      hiddenAbility: 'zap',
      genders: mouse.genders,
      baseExp: mouse.baseExp,
      earlierStages: [],
      evolutions: [],
      taught: ['kept'],
      taughtBack: [],
    },
    sparkmouseplate: {
      kind: 'item',
      id: 'sparkmouseplate',
      of: 'sparkmouse',
      from: 'sparkmouse',
      items: ['flameplate'],
      num: mouse.num,
      ...named('Flame Sparkmouse'),
      ...drawn('sparkmouse-flame', 1205),
      types: ['Fire'],
      baseStats: { hp: 35, atk: 90, def: 40, spa: 90, spd: 50, spe: 90 },
      abilities: ['blaze', 'heat'],
      hiddenAbility: 'heat',
      genders: mouse.genders,
      baseExp: mouse.baseExp,
      earlierStages: [],
      evolutions: [],
    },
    sparkmouseresolute: {
      kind: 'move',
      id: 'sparkmouseresolute',
      of: 'sparkmouse',
      from: 'sparkmouse',
      move: 'secretsword',
      num: mouse.num,
      ...named('Resolute Sparkmouse'),
      ...drawn('sparkmouse-resolute', 1206),
      types: ['Electric', 'Fighting'],
      baseStats: mouse.baseStats,
      abilities: mouse.abilities,
      genders: mouse.genders,
      baseExp: mouse.baseExp,
      earlierStages: [],
      evolutions: [],
    },
    sparkmousesunny: { kind: 'fight', id: 'sparkmousesunny', of: 'sparkmouse', from: 'sparkmousenorth', num: mouse.num, ...named('Sunny Sparkmouse'), ...drawn('sparkmouse-sunny', 1204), types: ['Fire'], baseStats: mouse.baseStats },
    sparkratcream: { kind: 'looks', id: 'sparkratcream', of: 'sparkrat', num: rat.num, ...named('Berry Sparkrat'), ...drawn('sparkrat-cream', rat.num), types: rat.types, baseStats: rat.baseStats, evolutions: [] },
    sparkratcreamlove: { kind: 'looks', id: 'sparkratcreamlove', of: 'sparkrat', num: rat.num, ...named('Love Sparkrat'), ...drawn('sparkrat-cream-lovesweet', rat.num), types: rat.types, baseStats: rat.baseStats, evolutions: [] },
  },
}
