/**
 * A move's animation as Black and White 2 script it (decision 483), made the
 * app's own program when the animations are pinned (scripts/assets/lib/bw-compile.ts):
 * the effect machine's commands in order, each its name and its arguments
 * (numbers in the games' own units, a label as a command's index, a sound
 * as its name, a move as the game data's id), and where each variant
 * starts. A file from outside is untrusted: it is checked here.
 */
import { z } from 'zod'

/** Every command a move script of the games uses. */
export const BW_COMMANDS = [
  'End', 'Wait', 'WaitFrames', 'SetYield', 'Jump', 'IfVarConst', 'ChangeScript',
  'PlaySE', 'MoveSE', 'PanSE', 'PlayCry',
  'CameraMovePreset', 'CameraMove', 'CameraShake',
  'ParticleLoad', 'ParticleDelete', 'EmitterAdd', 'EmitterAddAt', 'EmitterAddOrtho', 'EmitterMove', 'EmitterMoveFrom', 'EmitterMoveOrtho', 'OrbitEmitters',
  'MultiCellSpriteMoveXY', 'MultiCellSpriteCircle', 'MultiCellSpriteScale', 'MultiCellSpriteRotate', 'MultiCellSpriteAlpha', 'MultiCellSpriteSetVanish',
  'MultiCellSpritePaletteFade', 'MultiCellSpriteSetMode', 'MultiCellSpriteSetValue', 'MultiCellSpriteMosaic', 'MultiCellSpriteCameraMode', 'MultiCellSpriteSwap',
  'SetVanish', 'PaletteFade', 'LoadBg', 'BgMove', 'BgWave', 'BgPaletteAnim', 'Gauge',
] as const
export type BwCommandName = (typeof BW_COMMANDS)[number]

const argument = z.union([z.number().int().min(-0x80000000).max(0xffffffff), z.string().min(1).max(64)])

export const bwProgram = z.strictObject({
  /** Where each variant starts, by command index. */
  variants: z.array(z.number().int().min(0)).min(1).max(16),
  commands: z.array(z.tuple([z.enum(BW_COMMANDS)]).rest(argument)).min(1).max(1000),
})

export type BwProgram = { variants: number[]; commands: [string, ...(number | string)[]][] }
export type BwCheckedProgram = z.infer<typeof bwProgram>
