/**
 * Black and White 2's own move animations made the app's files (decision 483),
 * from the B2W2 decompilation fetched at a pinned commit into the cache (a
 * sparse clone of the folders read, checked to be that commit; nothing in it
 * is run): each move's script compiled, the particle sets those scripts load
 * converted with their textures, the backgrounds they lay drawn once, and
 * the palette animations listed. A move of the game data a script of Black
 * and White 2 animates is written; a script for no such move is left out.
 */
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import type { BwList } from '../../../src/animations/list.ts'
import { bwProgram } from '../../../src/animations/bw/script.ts'
import { CACHE } from '../../data/lib/pinned.ts'
import { drawBackground, readJascPalette, readPaletteAnimation, readScreenMap } from './bw-backgrounds.ts'
import { compileScript, macroConstants } from './bw-compile.ts'
import { convertParticleSet } from './bw-particles.ts'
import { readScriptText, scriptMove } from './bw-script-text.ts'
import { type Picture, pngBytes, pngIndices, readPng } from './png.ts'

export const BW_DECOMPILATION = {
  repository: 'https://github.com/fuddlesworth/pokebw2.git',
  commit: '0d9be105b563c48dbff260a1e8d2e127f91ae35b',
  folder: join(CACHE, 'effects-packs', 'pokebw2'),
  paths: ['include/asm/btlv_effvm.inc', 'res/battle/animations/moves/**', 'res/particles/btlv_effvm_particles/**', 'res/graphics/btlv_effvm_bg/**', 'res/graphics/btlv_effvm_pal_anim/**'],
} as const

/** The games' old names of moves the game data names otherwise. */
const RENAMED: Record<string, string> = { hijumpkick: 'highjumpkick', faintattack: 'feintattack', smellingsalt: 'smellingsalts', vicegrip: 'visegrip' }

const git = (...args: string[]): string => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()

/** The decompilation's folders read, at the pinned commit, in the cache. */
export function bwDecompilation(): string {
  const { folder, repository, commit, paths } = BW_DECOMPILATION
  if (!existsSync(join(folder, '.git'))) git('clone', '--quiet', '--filter=blob:none', '--no-checkout', repository, folder)
  git('-C', folder, 'sparse-checkout', 'set', '--no-cone', ...paths)
  git('-C', folder, 'checkout', '--quiet', commit)
  if (git('-C', folder, 'rev-parse', 'HEAD') !== commit) throw new Error(`${folder} is not at commit ${commit}`)
  return folder
}

const pad = (value: number): string => String(value).padStart(3, '0')
const pad2 = (value: number): string => String(value).padStart(2, '0')

/** Writes Black and White's files through `write` and says where each is. */
export async function pinBlackAndWhite(root: string, moves: ReadonlySet<string>, write: (path: string, content: Uint8Array) => Promise<void>): Promise<{ list: BwList; report: string[] }> {
  const constants = macroConstants(await readFile(join(root, 'include/asm/btlv_effvm.inc'), 'utf8'))
  const list: BwList = { moves: {}, particles: {}, backgrounds: {}, paletteAnimations: {} }
  const particleSets = new Set<number>()
  const backgrounds = new Map<number, Set<number>>()
  const animations = new Set<number>()
  const scriptsDir = join(root, 'res/battle/animations/moves')
  for (const file of (await readdir(scriptsDir)).sort()) {
    const text = await readFile(join(scriptsDir, file), 'utf8')
    const named = scriptMove(text)
    const move = named ? (RENAMED[named] ?? named) : undefined
    if (!move || (!moves.has(move) && move !== 'struggle')) continue
    const program = bwProgram.parse(compileScript(readScriptText(text), constants))
    const loaded = new Set<number>()
    const animated = new Set<number>()
    for (const [op, first] of program.commands) {
      if (typeof first !== 'number') continue
      if (op === 'ParticleLoad') particleSets.add(first)
      if (op === 'LoadBg') loaded.add(first)
      if (op === 'BgPaletteAnim') animated.add(first)
    }
    for (const background of loaded) backgrounds.set(background, new Set([...(backgrounds.get(background) ?? []), ...animated]))
    for (const animation of animated) animations.add(animation)
    const path = `bw/moves/${move}.json`
    await write(path, new TextEncoder().encode(JSON.stringify(program)))
    list.moves[move] = `/animations/${path}`
  }

  const setsDir = join(root, 'res/particles/btlv_effvm_particles')
  for (const id of [...particleSets].sort((a, b) => a - b)) {
    const dir = join(setsDir, String(id))
    const source = JSON.parse(await readFile(join(dir, 'particles.json'), 'utf8')) as { textures: { name: string }[] }
    const pictures = new Map<string, Picture>()
    for (const texture of source.textures) pictures.set(texture.name, await readPng(join(dir, `${texture.name}.png`)))
    const { resource, picture } = convertParticleSet(source, pictures)
    await write(`bw/particles/${id}.json`, new TextEncoder().encode(JSON.stringify(resource)))
    await write(`bw/particles/${id}.png`, pngBytes(picture))
    list.particles[id] = { url: `/animations/bw/particles/${id}.json`, picture: `/animations/bw/particles/${id}.png` }
  }

  const animationDir = join(root, 'res/graphics/btlv_effvm_pal_anim')
  const animationColours = new Map<number, ReturnType<typeof readJascPalette>>()
  for (const file of [...animations].sort((a, b) => a - b)) {
    list.paletteAnimations[file] = readPaletteAnimation(new Uint8Array(await readFile(join(animationDir, `${pad2(file)}.bin`))))
    animationColours.set(file, readJascPalette(await readFile(join(animationDir, `${pad2(file + 1)}.pal`), 'utf8')))
  }
  const backgroundDir = join(root, 'res/graphics/btlv_effvm_bg')
  for (const [file, animatedBy] of [...backgrounds].sort(([a], [b]) => a - b)) {
    const map = readScreenMap(new Uint8Array(await readFile(join(backgroundDir, `${pad(file)}.nscr`))))
    const tiles = pngIndices(new Uint8Array(await readFile(join(backgroundDir, `${pad(file + 1)}.png`))), `${pad(file + 1)}.png`)
    const colours = readJascPalette(await readFile(join(backgroundDir, `${pad(file + 2)}.pal`), 'utf8'))
    await write(`bw/backgrounds/${file}.png`, pngBytes(drawBackground(map, tiles, colours)))
    const palettes: Record<string, string> = {}
    for (const animation of animatedBy) {
      const anim = list.paletteAnimations[animation]
      const animColours = animationColours.get(animation)
      if (!anim || !animColours) continue
      for (const palette of new Set(anim.palettes)) {
        const path = `bw/backgrounds/${file}-${animation}-${palette}.png`
        await write(path, pngBytes(drawBackground(map, tiles, colours, animColours.slice((palette - 8) * 16, (palette - 7) * 16))))
        palettes[`${animation}-${palette}`] = `/animations/${path}`
      }
    }
    list.backgrounds[file] = { url: `/animations/bw/backgrounds/${file}.png`, width: map.width, height: map.height, palettes }
  }
  const lacking = [...moves].filter((move) => !(move in list.moves))
  return {
    list,
    report: [
      `- Black and White 2's own (decision 483): ${Object.keys(list.moves).length} moves, ${Object.keys(list.particles).length} particle sets, ${Object.keys(list.backgrounds).length} backgrounds, ${Object.keys(list.paletteAnimations).length} palette animations, from the decompilation at commit \`${BW_DECOMPILATION.commit.slice(0, 8)}\`. Moves of the game data it has no script for (the fan project's play): ${lacking.length}.`,
    ],
  }
}
