import { describe, expect, it } from 'vitest'
import type { AnimationData, AnimationFile } from '../animations/animation'
import type { AnimationList } from '../animations/list'
import { animationUrls, animationsToKeep } from './animation-needs'

/** A made-up list: animations by name, sheets and sounds by id, two pictures. */
const list = (names: string[]): AnimationList => ({
  version: 'test',
  animations: Object.fromEntries(names.map((name) => [name, `/animations/data/${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`])),
  sheets: { blast: { url: '/animations/sheets/blast.png', width: 960, height: 192 }, glow: { url: '/animations/sheets/glow.png', width: 192, height: 192 } },
  sounds: { boom: '/animations/sounds/boom.wav' },
  pictures: { 'doll-front': '/animations/pictures/doll-front.png', 'weather-hail': '/animations/pictures/weather-hail.png' },
  bw: { moves: {}, particles: {}, backgrounds: {}, paletteAnimations: {} },
  aliases: {},
})
const part = (sheet: string | null, timings: AnimationData['timings'] = []): AnimationData => ({ sheet, frames: [], timings })

describe('what a device keeps of the animations', () => {
  it("keeps the moves of the Pokémon it plays and of its campaigns' enemies, both versions, then the shared ones, each once", () => {
    const known = list(['Move:TACKLE', 'OppMove:TACKLE', 'Move:EMBER', 'Move:STRUGGLE', 'Common:Burn', 'Move:SURF'])
    const holdings = { characters: [{ species: 'pikachu', gender: 'M' as const, moves: [{ id: 'tackle' }, { id: 'ember' }] }], enemies: [{ species: 'machop', gender: 'M' as const, moves: [{ id: 'tackle' }] }] }
    expect(animationsToKeep(holdings, known)).toEqual(['Move:TACKLE', 'OppMove:TACKLE', 'Move:EMBER', 'Move:STRUGGLE', 'Common:Burn'])
    expect(animationsToKeep({ characters: [], enemies: [] }, known)).toEqual([])
  })

  it("adds each animation's file, sheets and sounds after the pictures, and only the file of one not read yet", () => {
    const known = list(['Move:EMBER', 'Move:SURF'])
    const files: Record<string, AnimationFile> = {
      'Move:EMBER': {
        parts: [
          part('blast', [
            { frame: 0, kind: 'sound', sound: 'boom', volume: 80, pitch: 100 },
            { frame: 2, kind: 'set', plane: 'back', picture: 'glow', x: 0, y: 0, opacity: 255, color: [0, 0, 0, 0] },
          ]),
        ],
      },
    }
    expect(animationUrls(['Move:EMBER', 'Move:SURF'], known, (name) => files[name])).toEqual([
      '/animations/pictures/doll-front.png',
      '/animations/pictures/weather-hail.png',
      '/animations/data/move-ember.json',
      '/animations/sheets/blast.png',
      '/animations/sheets/glow.png',
      '/animations/sounds/boom.wav',
      '/animations/data/move-surf.json',
    ])
  })
})
