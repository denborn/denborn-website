/**
 * The moves the fan project lacks, drawn as Pokémon Showdown draws them
 * (decisions 438 and 475): Blazing, Combat, Magical, Noxious and Wicked
 * Torque, Hard Press and Ivy Cudgel, translated from its client's table of
 * move animations (`battle-animations-moves.ts`, commit ce010f8d, CC0-1.0).
 * Tera Blast is Showdown's Scald, and the fan project has Scald: it is a
 * stand-in of data-sources/animation-stand-ins.json instead. Showdown's
 * animations are silent; each here carries a sound of the fan project,
 * proposed and heard on the board (decision 475).
 */
import { type EffectPicture, type PictureVariant, type SceneSprite, ShowdownScene } from './showdown-scene.ts'
import { SHOWDOWN_DRAWINGS } from './showdown-max-moves.ts'

/** The pictures of Showdown's `fx/` folder these use, as its `BattleEffects` sizes them, with their checksums as served on 2026-12-05. CC0, as its licence note says of that folder. */
export const SHOWDOWN_FX = {
  flareball: { w: 100, h: 100, sha256: '71ea72e1ddbec9b06d480037ad4782f9af3a1e057503fb6f6decce52fa0366c0' },
  wisp: { w: 100, h: 100, sha256: '593615fcc4c1be05b25000e975ef7fab9b524f2c98998df3d276528182e9467d' },
  waterwisp: { w: 100, h: 100, sha256: '827bff8398b1a9ed75351b2dfd1bfc08586c8f8f99abd0a7d120d28618ed1249' },
  blackwisp: { w: 100, h: 100, sha256: '73a9442d0e18e34c12d0a91cf31441b4b0636ecefb9b3eb8cdaabc18ca7e0fbd' },
  fireball: { w: 64, h: 64, sha256: '6eb03a7bb5da44d3b8db50302593af47c0e2eda500b93ea9af4d009a4f7b6d73' },
  bluefireball: { w: 64, h: 64, sha256: 'd700cae89458da55c490462831819bd8ee4497ddb7df0ff0e841de96547d97e5' },
  shine: { w: 127, h: 119, sha256: '405acecd4eb7d78d3a2a41a413244507f87fb251d7ebf1009e7c5f4273bdaaa2' },
  iceball: { w: 100, h: 100, sha256: '6daf927c0e06d28d2a6fa6376cd1cf990543a51510f4b99f87d8d8665c417d12' },
  mistball: { w: 100, h: 100, sha256: '427b075fe92f327f3416b3ded69fa4022f78816619d4c7af64caecdf58258491' },
  mudwisp: { w: 100, h: 100, sha256: 'e8b2f8c00eff27999cdb63353be5e41b705953321c827a5c3f3a8854a140607a' },
  energyball: { w: 100, h: 100, sha256: '3e69c9ef298a14a124242ae56ac4f54351b62e05269dcbc096df676c45744156' },
  leaf1: { w: 32, h: 26, sha256: '608a387738675f34f9228be3e4f5a10089360c18a43f7df2809975657f34f15e' },
  leaf2: { w: 40, h: 26, sha256: 'f540f8a8dafcb2ab1c7a6458809971799e633f34f20e447e08a0913faa4bcf48' },
  // Those the Max Moves' drawings use (showdown-max-moves.ts), as served on 2026-12-08: their `BattleEffects` size, to which Showdown stretches each.
  electroball: { w: 100, h: 100, sha256: 'f50149077f6a166a244fbcab68bedbe51de60659e108bcda9edb13c2929a486e' },
  fist: { w: 55, h: 49, sha256: '736557438945ea08fab6016e536514d4707bcd3171f4b9a00d5caeffca0fab86' },
  greenmetal1: { w: 45, h: 45, sha256: '937bb2a30e6376456c1cd0cc5f28388cad80d2a97f8762b232bd522df49587aa' },
  greenmetal2: { w: 45, h: 45, sha256: 'fdb3e0ab5f1e705b0dc510b49dc626689839cde37a1ddf94a415cda4494aa18f' },
  impact: { w: 127, h: 119, sha256: '449609c8e60197bb6ebadee98a9766a5a45b9354fb00565a5d00cd54e752aa1d' },
  lightning: { w: 41, h: 229, sha256: '9cd02417ef80d9ff187ba6cf73cfeffeaf3f55c950cb6402849e6d34a552478a' },
  purplewisp: { w: 100, h: 100, sha256: '36ff479ebcdeea0d1946a9f70644e9623cc2d8591577b689ed4504728a8f4b14' },
  rock1: { w: 64, h: 80, sha256: 'c6c30c369aad2b4c8211a8a9f75583d7ccd58d93d641c352b63fafd6e7253739' },
  rock2: { w: 66, h: 72, sha256: '8c403a0a38b9e745329eddedce5c1eb9676be36f7aa8040732b0a8d5c90c516a' },
  rocks: { w: 100, h: 100, sha256: '132c0725f1afd584ac5b754c337cca7568c5d5d49058c476601f0af37a98e6b8' },
  shadowball: { w: 100, h: 100, sha256: '095793124bd03f8fb03449b865f8b6dba95bb6325105510eed5f598367c997d5' },
} as const
export type ShowdownFx = keyof typeof SHOWDOWN_FX

/** One stand-in: how it is drawn, and its sounds by the fan project's file names, at milliseconds into it. */
export interface StandIn {
  move: string
  draw: (scene: ShowdownScene, picture: (id: ShowdownFx, filter?: string) => PictureVariant) => void
  sounds: readonly { at: number; sound: string }[]
}

/** The five Torques share one drawing (Showdown's comment: "rev up once in place, then flash twice more on the way there, and finally explode on contact"), each with its own pictures. */
interface TorqueLook {
  ball: (i: number) => [ShowdownFx, string]
  ballOpacity: number
  wisp: [ShowdownFx, string]
  /** The wisp's opacity at step i, given the ball's two opacities. */
  wispOpacity: (opct: readonly number[], i: number, end: boolean) => number
  projectile: [ShowdownFx, string]
  projectileScale?: number
}

function torque(look: TorqueLook): StandIn['draw'] {
  return (scene, picture) => {
    const { attacker, defender } = scene
    const size = [2, 3]
    const opct = [0.3, 0.6]
    const tick = 120
    const stepX = (defender.x - attacker.x) / 10
    const stepY = (defender.y - attacker.y) / 10
    const stepZ = (defender.z - attacker.z) / 10
    const tallerBy = 35
    const projectileSpeed = 10
    const steps = [0, 0, 0, 1, 3, 6, 10, 12.5]
    let ball: ReturnType<ShowdownScene['showEffect']> | undefined
    let wisp: ReturnType<ShowdownScene['showEffect']> | undefined
    for (let i = 0; i < 7; i++) {
      const offset1 = steps[i] ?? 0
      const offset2 = steps[i + 1] ?? 0
      const at = (offset: number, scale: number, opacity: number, time: number) => ({
        x: attacker.x + offset * stepX,
        y: attacker.y + offset * stepY + tallerBy,
        z: attacker.z + offset * stepZ,
        scale,
        opacity,
        time,
      })
      const after = i === 6 ? 'explode' : undefined
      const ballStart = at(offset1, size[i % 2] ?? 2, (opct[i % 2] ?? 0) * look.ballOpacity, 0)
      const ballEnd = at(offset2, size[(i + 1) % 2] ?? 2, (opct[(i + 1) % 2] ?? 0) * look.ballOpacity, tick)
      const [ballFx, ballFilter] = look.ball(i)
      ball = ball ? scene.animateEffect(ball, ballStart, ballEnd, 'swing', after) : scene.showEffect(picture(ballFx, ballFilter), ballStart, ballEnd, 'swing', after)
      const wispStart = at(offset1, size[i % 2] ?? 2, look.wispOpacity(opct, i, false), 0)
      const wispEnd = at(offset2, size[(i + 1) % 2] ?? 2, look.wispOpacity(opct, i, true), tick)
      wisp = wisp ? scene.animateEffect(wisp, wispStart, wispEnd, 'swing', after) : scene.showEffect(picture(...look.wisp), wispStart, wispEnd, 'swing', after)
      for (const side of [i % 2, (i + 1) % 2]) {
        scene.showEffect(
          picture(...look.projectile),
          {
            x: attacker.x + offset1 * stepX + projectileSpeed * (side ? 2 : -2),
            y: attacker.y + offset1 * stepY,
            z: attacker.z + offset1 * stepZ,
            ...(look.projectileScale ? { scale: look.projectileScale } : {}),
            opacity: 0.5,
            time: i * tick,
          },
          {
            x: attacker.x + offset1 * stepX + projectileSpeed * (side ? 3 : -3),
            y: attacker.y + offset1 * stepY - projectileSpeed,
            z: attacker.behind(projectileSpeed) + offset1 * stepZ,
            time: (i + 1) * tick,
          },
          'ballistic',
          'fade',
        )
      }
    }
    attacker.delay(tick * 2)
    attacker.anim({ x: attacker.x + stepX * 4, y: attacker.y + stepY * 4, z: attacker.z + stepZ * 4, time: (tick * 7) / 3 }, 'accel')
    attacker.anim({ time: (tick * 7) / 3 + 100 }, 'ballistic2Back')
    defender.delay(tick * 6 - 20)
    defender.anim({ z: defender.behind(20), time: 100 }, 'swing')
    defender.anim({ time: 300 }, 'swing')
  }
}

const plainWisp = (opct: readonly number[], i: number, end: boolean): number => opct[(end ? i : i + 1) % 2] ?? 0

/** The rev up and the contact of a Torque: the fan project's Shift Gear when it starts, a hit of its own type on contact (step 6, 720 ms). */
const torqueSounds = (hit: string): StandIn['sounds'] => [
  { at: 0, sound: 'PRSFX- Shift Gear' },
  { at: 720, sound: hit },
]

export const STAND_INS: readonly StandIn[] = [
  {
    move: 'BLAZINGTORQUE',
    draw: torque({ ball: () => ['flareball', 'hue-rotate(-12deg)'], ballOpacity: 1, wisp: ['wisp', ''], wispOpacity: plainWisp, projectile: ['fireball', ''] }),
    sounds: torqueSounds('PRSFX- Flame Charge1'),
  },
  {
    move: 'COMBATTORQUE',
    draw: torque({
      ball: () => ['flareball', 'brightness(1.5)'],
      ballOpacity: 1,
      wisp: ['waterwisp', ''],
      wispOpacity: (opct, i, end) => plainWisp(opct, i, end) * 0.75,
      projectile: ['fireball', 'brightness(1.5) hue-rotate(15deg)'],
    }),
    sounds: torqueSounds('PRSFX- Close Combat'),
  },
  {
    move: 'MAGICALTORQUE',
    draw: torque({
      ball: (i) => (i < 6 ? ['iceball', 'saturate(300%)'] : ['mistball', '']),
      ballOpacity: 1,
      wisp: ['wisp', ''],
      wispOpacity: plainWisp,
      projectile: ['shine', 'hue-rotate(90deg) saturate(300%)'],
      projectileScale: 0.5,
    }),
    sounds: torqueSounds('PRSFX- Dazzling Gleam'),
  },
  {
    move: 'NOXIOUSTORQUE',
    draw: torque({ ball: () => ['mistball', ''], ballOpacity: 1, wisp: ['waterwisp', 'brightness(1.5)'], wispOpacity: plainWisp, projectile: ['bluefireball', ''] }),
    sounds: torqueSounds('PRSFX- Poison Jab1'),
  },
  {
    move: 'WICKEDTORQUE',
    draw: torque({ ball: () => ['flareball', 'hue-rotate(-45deg)'], ballOpacity: 1.5, wisp: ['blackwisp', ''], wispOpacity: () => 0.5, projectile: ['fireball', 'hue-rotate(-45deg)'] }),
    sounds: torqueSounds('PRSFX- Night Slash1'),
  },
  { move: 'HARDPRESS', draw: hardPress, sounds: [{ at: 450, sound: 'PRSFX- Heavy Slam1' }] },
  { move: 'IVYCUDGEL', draw: ivyCudgel, sounds: [{ at: 420, sound: 'PRSFX- Wood Hammer' }] },
]

function hardPress(scene: ShowdownScene, picture: (id: ShowdownFx, filter?: string) => PictureVariant): void {
  const { attacker, defender } = scene
  const grey = picture('mistball', 'saturate(0)')
  scene.showEffect(grey, { x: defender.leftof(-60), y: defender.y + 20, z: defender.z, scale: 0.6, time: 0 }, { y: defender.y, time: 200 }, 'accel', 'fade')
  scene.showEffect(grey, { x: defender.leftof(-60), y: defender.y, z: defender.z, scale: 0.6, time: 200 }, { time: 400 }, 'accel', 'fade')
  scene.showEffect(grey, { x: defender.leftof(60), y: defender.y + 20, z: defender.z, scale: 0.6, time: 200 }, { y: defender.y, time: 400 }, 'accel', 'fade')
  const xPos = [1, 0, -1, 0]
  const zPos = [0, 1, 0, -1]
  for (let i = 0; i < 4; i++) {
    scene.showEffect(
      picture('mudwisp'),
      { x: defender.leftof(-60), y: defender.y - 15, z: defender.z, scale: 0.5, opacity: 0.6, time: 200 },
      { x: defender.leftof(-60) + 15 * (xPos[i] ?? 0), z: defender.z + 20 * (zPos[i] ?? 0), scale: 0.2, time: 400 },
      'ballistic2Under',
      'fade',
    )
    scene.showEffect(
      picture('mudwisp'),
      { x: defender.leftof(60), y: defender.y - 15, z: defender.z, scale: 0.5, opacity: 0.6, time: 400 },
      { x: defender.leftof(60) + 15 * (xPos[i] ?? 0), z: defender.z + 20 * (zPos[i] ?? 0), scale: 0.2, time: 600 },
      'ballistic2Under',
      'fade',
    )
  }
  scene.showEffect(grey, { x: defender.leftof(-60), y: defender.y, z: defender.z, scale: 0.6, time: 450 }, { x: defender.leftof(-30), time: 650 }, 'accel', 'fade')
  scene.showEffect(grey, { x: defender.leftof(60), y: defender.y, z: defender.z, scale: 0.6, time: 450 }, { x: defender.leftof(30), time: 650 }, 'accel', 'fade')
  scene.showEffect(grey, { x: defender.leftof(-30), y: defender.y, z: defender.z, scale: 0.6, time: 650 }, { time: 850 }, 'linear', 'fade')
  scene.showEffect(grey, { x: defender.leftof(30), y: defender.y, z: defender.z, scale: 0.6, time: 650 }, { time: 850 }, 'linear', 'fade')
  attacker.delay(450)
  attacker.anim({ x: defender.x, y: defender.y, z: defender.behind(-5), time: 200 }, 'accel')
  attacker.anim({ time: 500 }, 'ballistic2Back')
  defender.delay(450)
  defender.anim({ xscale: 0.6, yscale: 1.3, time: 200 })
  defender.delay(200)
  defender.anim({ xscale: 1, yscale: 1, time: 150 })
}

function ivyCudgel(scene: ShowdownScene, picture: (id: ShowdownFx, filter?: string) => PictureVariant): void {
  const { defender } = scene
  for (const time of [420, 520]) {
    scene.showEffect(
      picture('energyball'),
      { x: defender.x, y: defender.y, z: defender.z, scale: 0, opacity: 1, time },
      { x: defender.leftof(-20), y: defender.y, z: defender.behind(20), scale: 3, opacity: 0, time: time + 280 },
      'linear',
    )
  }
  scene.showEffect(picture('leaf1'), { x: defender.x, y: defender.y - 40, z: defender.z, scale: 1, opacity: 1, time: 500 }, { x: defender.x, y: defender.y + 10, z: defender.z, scale: 1.25, opacity: 0.4, time: 700 }, 'decel', 'fade')
  scene.showEffect(picture('leaf2'), { x: defender.x - 40, y: defender.y - 40, z: defender.z, scale: 1, opacity: 1, time: 600 }, { x: defender.x - 30, y: defender.y, z: defender.z, scale: 1.25, opacity: 0.4, time: 800 }, 'decel', 'fade')
  scene.showEffect(picture('leaf2'), { x: defender.x + 40, y: defender.y - 40, z: defender.z, scale: 1, opacity: 1, time: 700 }, { x: defender.x + 40, y: defender.y, z: defender.z, scale: 1.25, opacity: 0.4, time: 900 }, 'decel', 'fade')
  defender.delay(420)
  defender.anim({ y: defender.y - 30, z: defender.behind(20), yscale: 0.5, time: 0 }, 'swing')
  defender.anim({ time: 480 }, 'swing')
}

/** Every picture variant the stand-ins and the Max Moves' drawings draw, in the order they come: their places in the sheet. */
export function standInVariants(): { variants: PictureVariant[]; byMove: Map<string, { scene: ShowdownScene; sounds: StandIn['sounds'] }>; byDrawing: Map<string, ShowdownScene> } {
  const variants: PictureVariant[] = []
  const picture = (id: ShowdownFx, filter = ''): PictureVariant => {
    const found = variants.find((variant) => variant.picture.id === id && variant.filter === filter)
    if (found) return found
    const fx: EffectPicture = { id, w: SHOWDOWN_FX[id].w, h: SHOWDOWN_FX[id].h }
    const made = { picture: fx, filter }
    variants.push(made)
    return made
  }
  const byMove = new Map<string, { scene: ShowdownScene; sounds: StandIn['sounds'] }>()
  for (const standIn of STAND_INS) {
    const scene = new ShowdownScene()
    standIn.draw(scene, picture)
    byMove.set(standIn.move, { scene, sounds: standIn.sounds })
  }
  const byDrawing = new Map<string, ShowdownScene>()
  for (const [name, draw] of Object.entries(SHOWDOWN_DRAWINGS)) {
    const scene = new ShowdownScene()
    // Showdown's calls, as its drawings make them: an effect by its name.
    draw(
      {
        showEffect: (effect, start, end, transition, after) => scene.showEffect(typeof effect === 'string' ? picture(effect) : effect, start, end, transition, after),
        backgroundEffect: (css, duration, opacity, delay) => {
          scene.backgroundEffect(css, duration, opacity, delay)
        },
      },
      [scene.attacker, scene.defender],
    )
    byDrawing.set(name, scene)
  }
  return { variants, byMove, byDrawing }
}

export type { SceneSprite }
