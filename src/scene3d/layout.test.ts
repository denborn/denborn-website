import { describe, expect, it } from 'vitest'
import { CANDIDATES, CIRCLE_RADIUS, GROUNDS, type Prop, SCENES, dirtDistance, heightAt, isPathStone, offCircles, reachOf, sceneLayout } from './layout'
import { placeNamed } from './places'

/** Every place the scene draws: those offered, and the board's candidates. */
const EVERY = [...SCENES, ...CANDIDATES]

const [player] = GROUNDS
const prop = (model: string, x: number, z: number): Prop => ({ model, at: [x, 0, z], scale: 1, turn: 0, vary: 0, casts: true })
const gap = (p: Prop): number => Math.min(...GROUNDS.map(([x, , z]) => Math.hypot(p.at[0] - x, p.at[2] - z))) - reachOf(p)

describe('nothing stands on a battle circle (decisions 516, 517)', () => {
  it.each(EVERY)('in the %s, everything but the path stones keeps off both circles', (scene) => {
    const on = sceneLayout(scene).props.filter((p) => !isPathStone(p.model) && gap(p) < CIRCLE_RADIUS)
    expect(on.map((p) => p.model)).toEqual([])
  })

  it('moves a placed thing straight out until it clears the circle', () => {
    if (!player) throw new Error('no ground')
    const moved = offCircles('forest', prop('Bush_Common', player[0] + 2, player[2]), false)
    expect(moved?.at[2]).toBeCloseTo(player[2])
    expect(moved && gap(moved)).toBeGreaterThanOrEqual(CIRCLE_RADIUS)
  })

  it('keeps a raised thing as high above the ground when it moves it', () => {
    if (!player) throw new Error('no ground')
    const raised: Prop = { ...prop('Bush_Common', player[0] + 2, player[2]), rise: 4 }
    const moved = offCircles('forest', raised, false)
    expect(moved && moved.at[1] - heightAt('forest', moved.at[0], moved.at[2])).toBeCloseTo(4)
  })

  it('leaves out a scattered thing that falls on a circle, and keeps one that does not', () => {
    if (!player) throw new Error('no ground')
    expect(offCircles('forest', prop('Grass_Common_Short', player[0] + 1, player[2]), true)).toBeUndefined()
    expect(offCircles('forest', prop('Grass_Common_Short', player[0] + 20, player[2]), true)).toBeDefined()
  })

  it('keeps a path stone where it lies: the scene cuts it at the edge', () => {
    if (!player) throw new Error('no ground')
    const stone = prop('RockPath_Round_Thin', player[0], player[2] - 4)
    expect(offCircles('desert', stone, true)).toBe(stone)
  })

  it.each(EVERY.filter((scene) => placeNamed(scene).water))('in the %s, the water stays under the floor round both grounds', (scene) => {
    const level = placeNamed(scene).water?.level ?? 0
    const wet = GROUNDS.flatMap(([gx, , gz]) =>
      Array.from({ length: 72 }, (_, i) => {
        const a = (i / 72) * 2 * Math.PI
        const r = (CIRCLE_RADIUS + 2) * ((i % 3) + 1) / 3
        return [gx + r * Math.cos(a), gz + r * Math.sin(a)] as const
      }).filter(([x, z]) => heightAt(scene, x, z) < level),
    )
    expect(wet).toEqual([])
  })
})

describe('a place', () => {
  it.each(EVERY)('is laid out the same every time (%s)', (scene) => {
    expect(sceneLayout(scene)).toEqual(sceneLayout(scene))
  })

  it.each(EVERY)('grows no grass on its dirt (%s)', (scene) => {
    const layout = sceneLayout(scene)
    const onDirt = layout.props.filter((p) => p.model.startsWith('Grass') && dirtDistance(layout, p.at[0], p.at[2]) < 0.5)
    expect(onDirt).toEqual([])
  })
})
