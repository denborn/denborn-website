/**
 * The made-up pack of this folder's tests, with what a character's progress
 * needs: a line that evolves by a level and by an item, two Pokémon that
 * evolve every other way, Abilities in every place, and items that each do
 * one thing. Nothing here is a real Pokémon, move, type or item.
 */
import type { DataPack, ItemData, SpeciesData } from '../data/types.ts'
import type { BagEffect } from '../game-rules/bag-effects.ts'
import { move, species, testPack } from './test-pack.ts'

const named = (id: string) => ({ en: id, fr: id })

function item(id: string, part: Partial<Pick<ItemData, 'holdable' | 'bag' | 'reusable' | 'ppUps' | 'evolution'>>): ItemData {
  return { id, name: named(id), description: named(id), icon: { from: 'showdown', index: 0 }, holdable: false, berry: false, ...part }
}
const bagItem = (id: string, bag: BagEffect): ItemData => item(id, { bag })

function theMouse(): SpeciesData {
  const mouse = testPack.species.sparkmouse
  if (!mouse) throw new Error('The test pack has lost its mouse')
  return mouse
}
const mouse = theMouse()

/** A later form of the mouse: the same moves and more HP, with the Abilities and the evolutions the test asks for. */
function form(id: string, num: number, abilities: string[], hiddenAbility: string | undefined, evolutions: SpeciesData['evolutions'] = []): SpeciesData {
  const made = species(id, num, { genders: ['M', 'F'], abilities, baseStats: { hp: 70, atk: 85, def: 60, spa: 80, spd: 80, spe: 110 }, learnset: [...mouse.learnset, { move: 'kept', level: 0 }] })
  return { ...made, evolutions, ...(hiddenAbility ? { hiddenAbility } : {}) }
}

/** A form the pup evolves into, of the genders the test asks for. */
const pupForm = (id: string, num: number, genders: SpeciesData['genders'] = ['M', 'F']): SpeciesData => ({ ...form(id, num, ['zap'], undefined), genders })

export const progressPack: DataPack = {
  ...testPack,
  species: {
    ...testPack.species,
    // First place "zap", hidden place "hiddenzap"; it evolves from level 20.
    sparkmouse: { ...mouse, hiddenAbility: 'hiddenzap', evolutions: [{ to: 'sparkrat', needs: [{ need: 'level', level: 20 }] }] },
    // Two ordinary places and a hidden one; it evolves with a stone, with the cord, and into something the pack does not have.
    sparkrat: form('sparkrat', 4, ['zap', 'buzz', 'hiddenbuzz'], 'hiddenbuzz', [
      { to: 'sparklord', needs: [{ need: 'item', item: 'stone' }] },
      { to: 'sparkking', needs: [{ need: 'item', item: 'cord' }] },
      { to: 'nowhere', needs: [{ need: 'level', level: 1 }] },
    ]),
    // One place only, and none hidden.
    sparklord: form('sparklord', 5, ['lordly'], undefined),
    sparkking: form('sparkking', 6, ['zap', 'hiddenking'], 'hiddenking'),
    // Two ordinary places, with other Abilities in them.
    sparkduke: form('sparkduke', 7, ['calm', 'storm'], undefined),
    // As much Attack as Defense by its species, so that its own points and nature decide; it evolves by a move, by its
    // Attack against its Defense from level 20, beside a golem, into a form only females take, and into one with no gender.
    sparkpup: {
      ...form('sparkpup', 8, ['zap'], undefined, [
        { to: 'sparkdancer', needs: [{ need: 'move', move: 'spark' }] },
        { to: 'sparkbrute', needs: [{ need: 'level', level: 20 }, { need: 'stats', attack: 'above' }] },
        { to: 'sparkwall', needs: [{ need: 'level', level: 20 }, { need: 'stats', attack: 'below' }] },
        { to: 'sparkpost', needs: [{ need: 'level', level: 20 }, { need: 'stats', attack: 'equal' }] },
        { to: 'sparktwin', needs: [{ need: 'teammate', species: 'stonegolem' }] },
        { to: 'sparkqueen', needs: [{ need: 'level', level: 30 }] },
        { to: 'sparkshell', needs: [{ need: 'level', level: 30 }] },
      ]),
      baseStats: { hp: 40, atk: 60, def: 60, spa: 40, spd: 40, spe: 40 },
    },
    sparkdancer: pupForm('sparkdancer', 9),
    sparkbrute: pupForm('sparkbrute', 10),
    sparkwall: pupForm('sparkwall', 11),
    sparkpost: pupForm('sparkpost', 13),
    sparktwin: pupForm('sparktwin', 14),
    sparkqueen: pupForm('sparkqueen', 15, ['F']),
    sparkshell: pupForm('sparkshell', 16, ['N']),
    // It evolves by a move of a type and a bell, from level 32 beside a teammate of a type, by one of two candies, for
    // Pokédollars, and once it has used a move 20 times (decisions 396 to 408).
    sparkkit: form('sparkkit', 17, ['zap'], undefined, [
      { to: 'sparkfay', needs: [{ need: 'moveType', type: 'Sparkle' }, { need: 'item', item: 'bell' }] },
      { to: 'sparkshade', needs: [{ need: 'level', level: 32 }, { need: 'teammateType', type: 'Shadow' }] },
      { to: 'sparkcake', needs: [{ need: 'anyItem', items: ['candyred', 'candyblue'] }] },
      { to: 'sparkgold', needs: [{ need: 'money', amount: 999 }] },
      { to: 'sparkfist', needs: [{ need: 'moveUses', move: 'spark', uses: 20 }] },
    ]),
    sparkfay: pupForm('sparkfay', 18),
    sparkshade: pupForm('sparkshade', 19),
    sparkcake: pupForm('sparkcake', 20),
    sparkgold: pupForm('sparkgold', 21),
    sparkfist: pupForm('sparkfist', 23),
    // A species the engine splits by gender, and the kitten that evolves into it (decision 409): its females are its female
    // form, with other stats, another hidden Ability and one more move.
    sparkkitten: form('sparkkitten', 24, ['zap', 'buzz', 'hiddenzap'], 'hiddenzap', [{ to: 'sparkcat', needs: [{ need: 'level', level: 25 }] }]),
    sparkcat: { ...form('sparkcat', 25, ['keen', 'sly', 'trick'], 'trick'), genderRatio: { M: 0.5, F: 0.5 } },
    shadegolem: { ...species('shadegolem', 22, { genders: ['N'], abilities: ['sturdy'], baseStats: { hp: 80, atk: 110, def: 130, spa: 55, spd: 65, spe: 45 }, learnset: [{ move: 'tackle', level: 1 }] }), types: ['Shadow'] },
  },
  moves: {
    ...testPack.moves,
    glitter: { ...move('glitter', 15), type: 'Sparkle' },
  },
  forms: {
    ...testPack.forms,
    sparkcatf: {
      kind: 'gender',
      id: 'sparkcatf',
      of: 'sparkcat',
      num: 25,
      name: { en: 'Female Sparkcat', fr: 'Sparkcat femelle' },
      formName: { en: 'Female', fr: 'Femelle' },
      iconCell: 25,
      gender: 'F',
      types: ['Normal'],
      baseStats: { hp: 95, atk: 50, def: 60, spa: 90, spd: 80, spe: 100 },
      abilities: ['keen', 'sly', 'charm'],
      hiddenAbility: 'charm',
      learnset: [...mouse.learnset, { move: 'kept', level: 0 }, { move: 'glitter', level: 1 }],
      sprite: null,
      femaleSprite: false,
      spriteFile: 'sparkcat',
    },
  },
  items: {
    ...testPack.items,
    tonic: bagItem('tonic', { heal: 20 }),
    draught: bagItem('draught', { heal: { fraction: 0.5 } }),
    cureall: bagItem('cureall', { heal: 'full', cure: 'all' }),
    salve: bagItem('salve', { cure: ['psn', 'tox'] }),
    ether: bagItem('ether', { restorePp: { amount: 10, scope: 'one' } }),
    elixir: bagItem('elixir', { restorePp: { amount: 'full', scope: 'all' } }),
    phoenix: bagItem('phoenix', { revive: 'half' }),
    sun: bagItem('sun', { revive: 'full' }),
    ash: bagItem('ash', { reviveAll: true }),
    flute: item('flute', { bag: { cure: ['slp'] }, reusable: true }),
    xpower: bagItem('xpower', { boost: { stat: 'atk', stages: 2 } }),
    ppup: item('ppup', { ppUps: 1 }),
    ppmax: item('ppmax', { ppUps: 3 }),
    stone: item('stone', { holdable: true, evolution: true }),
    cord: item('cord', { evolution: true }),
    bell: item('bell', { evolution: true }),
    candyred: item('candyred', { holdable: true, evolution: true }),
    candyblue: item('candyblue', { holdable: true, evolution: true }),
    charm: item('charm', { holdable: true }),
  },
}
