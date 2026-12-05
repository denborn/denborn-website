/**
 * A particle set of Black and White 2's battle (decision 483) made the app's
 * own: its emitters as the decompilation describes them
 * (`res/particles/btlv_effvm_particles/<n>/particles.json` of fuddlesworth/pokebw2
 * at commit 0d9be105, read as data), each texture named by its index, and
 * its textures (`texture<k>.png`, the games' own pictures) laid side by side
 * in one picture. Nothing in the decompilation is run.
 */
import { type ParticleResource, particleResource } from '../../../src/animations/bw/particle-resource.ts'
import { type Picture, blank, paste } from './png.ts'

interface SourceTexture {
  name: string
  repeat: 'none' | 's' | 't' | 'st'
  flip: 'none' | 's' | 't' | 'st'
}

/** Textures no wider than this lie in one row; past it a new row starts. */
const ROW = 1024

/** The set made the app's: its resource checked by the app's schema, and its textures' picture. */
export function convertParticleSet(source: unknown, pictures: ReadonlyMap<string, Picture>): { resource: ParticleResource; picture: Picture } {
  const { emitters, textures } = source as { emitters: Record<string, unknown>[]; textures: SourceTexture[] }
  const indexOf = new Map(textures.map((texture, index) => [texture.name, index]))
  const index = (name: unknown): number => {
    const found = typeof name === 'string' ? indexOf.get(name) : undefined
    if (found === undefined) throw new Error(`a texture the set does not have: ${String(name)}`)
    return found
  }
  // Shelves: each texture at the right of the one before, a new row past ROW.
  const placed: { x: number; y: number; picture: Picture }[] = []
  let x = 0
  let y = 0
  let rowHeight = 0
  for (const texture of textures) {
    const picture = pictures.get(texture.name)
    if (!picture) throw new Error(`no picture for ${texture.name}`)
    if (x > 0 && x + picture.width > ROW) {
      x = 0
      y += rowHeight
      rowHeight = 0
    }
    placed.push({ x, y, picture })
    x += picture.width
    rowHeight = Math.max(rowHeight, picture.height)
  }
  const width = Math.max(1, ...placed.map((each) => each.x + each.picture.width))
  const height = Math.max(1, ...placed.map((each) => each.y + each.picture.height))
  const picture = blank(width, height)
  for (const each of placed) paste(picture, each.picture, each.x, each.y)
  const resource = particleResource.parse({
    emitters: emitters.map((emitter) => {
      const textureAnim = emitter.textureAnim as { textures: unknown[] } | undefined
      const child = emitter.childResource as { texture: unknown } | undefined
      return {
        ...emitter,
        texture: index(emitter.texture),
        ...(textureAnim ? { textureAnim: { ...textureAnim, textures: textureAnim.textures.map(index) } } : {}),
        ...(child ? { childResource: { ...child, texture: index(child.texture) } } : {}),
      }
    }),
    textures: textures.map((texture, at) => ({
      x: placed[at]?.x ?? 0,
      y: placed[at]?.y ?? 0,
      width: placed[at]?.picture.width,
      height: placed[at]?.picture.height,
      repeat: texture.repeat,
      flip: texture.flip,
    })),
  })
  return { resource, picture }
}
