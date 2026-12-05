/**
 * Black and White's own move animations on Denborn's scene (decision 483):
 * their particles in three bands (behind both Pokémon, between them, in
 * front), drawn with WebGL as the games' 3D engine draws them (a texture
 * times a colour, seen through by alpha, nearest texel, repeated or mirrored
 * as the texture says), and behind both Pokémon the background a script
 * lays and the darkening it gives the ground. One WebGL context draws each
 * band in turn; a band's own canvas takes its picture. Nothing in it is
 * pressed or read.
 */
import { type CSSProperties, useLayoutEffect, useRef } from 'react'
import { bwBackground, bwParticlePicture, bwParticleResource } from '../animations/bw/files'
import type { ParticleQuad } from '../animations/bw/particle-draw'
import { type BwSceneMap, type MappedSprite, rgbOf } from '../animations/bw/scene-map'
import type { BwFrame } from '../animations/bw/vm'
import type { AnimationLayer } from '../animations/place'
import type { BattlerAnimated } from './battler'
import { useScreenMetrics } from './Screen'

/** A frame of Black and White's animation, laid on the scene. */
export interface BwView {
  frame: BwFrame
  map: BwSceneMap
}

const SCREEN = { width: 256, height: 192 }

/** Which band a particle is drawn in: by its depth against the two Pokémon's; the ortho camera's always in front. */
export function bandOf(quad: Pick<ParticleQuad, 'depth' | 'ortho'>, depths: { near: number; far: number }): AnimationLayer {
  if (quad.ortho || quad.depth < depths.near) return 'front'
  if (quad.depth < depths.far) return 'middle'
  return 'back'
}

/** What a script does to a Pokémon, as the Battler takes it: turned and grown about its feet. */
export function bwBattlerAnimated(sprite: MappedSprite): BattlerAnimated {
  return { ...sprite, mirror: false, aboutFeet: true }
}

// --- The one WebGL context --------------------------------------------------------------------------------------------

const VERTEX = `
attribute vec2 a_position;
attribute vec2 a_uv;
attribute vec4 a_color;
varying vec2 v_uv;
varying vec4 v_color;
void main() {
  v_uv = a_uv;
  v_color = a_color;
  gl_Position = vec4(a_position, 0.0, 1.0);
}`
const FRAGMENT = `
precision mediump float;
uniform sampler2D u_texture;
varying vec2 v_uv;
varying vec4 v_color;
void main() {
  vec4 texel = texture2D(u_texture, v_uv);
  if (texel.a <= 0.0) discard;
  gl_FragColor = vec4(texel.rgb * v_color.rgb * v_color.a, texel.a * v_color.a);
}`

interface Renderer {
  canvas: HTMLCanvasElement
  gl: WebGLRenderingContext
  buffer: WebGLBuffer
  attributes: { position: number; uv: number; color: number }
  textures: Map<string, WebGLTexture>
}

let renderer: Renderer | null | undefined

function rendererOf(): Renderer | undefined {
  if (renderer !== undefined) return renderer ?? undefined
  renderer = null
  if (typeof document === 'undefined') return undefined
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false })
  if (!gl) return undefined
  const shader = (type: number, source: string): WebGLShader | null => {
    const made = gl.createShader(type)
    if (!made) return null
    gl.shaderSource(made, source)
    gl.compileShader(made)
    return gl.getShaderParameter(made, gl.COMPILE_STATUS) ? made : null
  }
  const vertex = shader(gl.VERTEX_SHADER, VERTEX)
  const fragment = shader(gl.FRAGMENT_SHADER, FRAGMENT)
  const program = gl.createProgram()
  const buffer = gl.createBuffer()
  if (!vertex || !fragment) return undefined
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return undefined
  gl.useProgram(program)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  renderer = {
    canvas,
    gl,
    buffer,
    attributes: { position: gl.getAttribLocation(program, 'a_position'), uv: gl.getAttribLocation(program, 'a_uv'), color: gl.getAttribLocation(program, 'a_color') },
    textures: new Map(),
  }
  return renderer
}

/** A texture of a set, cut from its picture once, repeated or mirrored past its edge as it says. */
function textureOf(gl: WebGLRenderingContext, cache: Map<string, WebGLTexture>, set: number, index: number): WebGLTexture | undefined {
  const key = `${set}:${index}`
  const kept = cache.get(key)
  if (kept) return kept
  const picture = bwParticlePicture(set)
  const rect = bwParticleResource(set)?.textures[index]
  if (!picture || !rect) return undefined
  const cut = document.createElement('canvas')
  cut.width = rect.width
  cut.height = rect.height
  cut.getContext('2d')?.drawImage(picture, rect.x, rect.y, rect.width, rect.height, 0, 0, rect.width, rect.height)
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cut)
  const wrap = (axis: 's' | 't'): number => (rect.repeat.includes(axis) ? (rect.flip.includes(axis) ? gl.MIRRORED_REPEAT : gl.REPEAT) : gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap('s'))
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap('t'))
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  cache.set(key, texture)
  return texture
}

/** Draws a band's particles into the shared canvas, at `scale` canvas pixels a DS pixel; gives the canvas. */
function drawBand(quads: readonly ParticleQuad[], map: BwSceneMap, scale: number): HTMLCanvasElement | undefined {
  const r = rendererOf()
  if (!r) return undefined
  const { gl, canvas } = r
  const width = Math.round(SCREEN.width * scale)
  const height = Math.round(SCREEN.height * scale)
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
  gl.viewport(0, 0, width, height)
  gl.clearColor(0, 0, 0, 0)
  gl.clear(gl.COLOR_BUFFER_BIT)
  const stride = 8
  let at = 0
  while (at < quads.length) {
    const first = quads[at]
    if (!first) break
    // Quads of one texture in a row are drawn together, in the games' order.
    let end = at
    while (end < quads.length && quads[end]?.set === first.set && quads[end]?.texture === first.texture) end++
    const texture = textureOf(gl, r.textures, first.set, first.texture)
    if (texture) {
      const data = new Float32Array((end - at) * 6 * stride)
      let offset = 0
      for (const quad of quads.slice(at, end)) {
        const corners = quad.corners.map(([x, y]) => {
          const laid = map.point(x, y, quad.depth)
          return [(laid.x / SCREEN.width) * 2 - 1, 1 - (laid.y / SCREEN.height) * 2] as const
        })
        for (const corner of [0, 1, 2, 0, 2, 3]) {
          const [x, y] = corners[corner] ?? [0, 0]
          const [u, v] = quad.uv[corner] ?? [0, 0]
          data.set([x, y, u, v, quad.color[0], quad.color[1], quad.color[2], quad.alpha], offset)
          offset += stride
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, r.buffer)
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW)
      const { position, uv, color } = r.attributes
      gl.enableVertexAttribArray(position)
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, stride * 4, 0)
      gl.enableVertexAttribArray(uv)
      gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, stride * 4, 8)
      gl.enableVertexAttribArray(color)
      gl.vertexAttribPointer(color, 4, gl.FLOAT, false, stride * 4, 16)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.drawArrays(gl.TRIANGLES, 0, (end - at) * 6)
    }
    at = end
  }
  return canvas
}

// --- The bands --------------------------------------------------------------------------------------------------------

/** One band of Black and White's animation; behind both Pokémon also the background and the ground's darkening. */
export function BwLayerView({ layer, view }: { layer: AnimationLayer; view: BwView | undefined }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const background = useRef<HTMLCanvasElement>(null)
  const { unit, ratio } = useScreenMetrics()
  const scale = unit * ratio
  useLayoutEffect(() => {
    const target = canvas.current
    const context = target?.getContext('2d')
    if (!target || !context) return
    const width = Math.round(SCREEN.width * scale)
    const height = Math.round(SCREEN.height * scale)
    if (target.width !== width || target.height !== height) {
      target.width = width
      target.height = height
    }
    context.clearRect(0, 0, width, height)
    if (!view) return
    const quads = view.frame.quads.filter((quad) => bandOf(quad, view.map.depths) === layer)
    if (quads.length === 0) return
    const drawn = drawBand(quads, view.map, scale)
    if (drawn) context.drawImage(drawn, 0, 0)
  })
  useLayoutEffect(() => {
    const target = background.current
    const context = target?.getContext('2d')
    if (!target || !context || layer !== 'back') return
    target.width = SCREEN.width
    target.height = SCREEN.height
    context.clearRect(0, 0, SCREEN.width, SCREEN.height)
    const shown = view?.frame.background
    if (!shown?.visible || shown.file === undefined) return
    const picture = bwBackground(shown.file, shown.palette)
    if (!picture) return
    const [ox, oy] = shown.offset
    const wrap = (value: number, size: number): number => ((value % size) + size) % size
    const width = picture.naturalWidth
    const height = picture.naturalHeight
    // The DS's scroll wraps the picture; a wave shifts each line on its own.
    for (let line = 0; line < SCREEN.height; line++) {
      const wave = shown.wave ? Math.trunc((shown.wave.amplitude / 4096) * Math.sin(((((line + shown.wave.phase) * shown.wave.step) % 360) * Math.PI) / 180)) : 0
      const sx = wrap(ox + (shown.wave?.mode === 0 ? wave : 0), width)
      const sy = wrap(oy + line + (shown.wave?.mode === 1 ? wave : 0), height)
      for (let x = -sx; x < SCREEN.width; x += width) context.drawImage(picture, 0, sy, width, 1, x, line, width, 1)
    }
    if (shown.fade.evy > 0) {
      const [r, g, b] = rgbOf(shown.fade.color)
      context.fillStyle = `rgb(${r} ${g} ${b} / ${shown.fade.evy / 16})`
      context.fillRect(0, 0, SCREEN.width, SCREEN.height)
    }
  })
  const stage = view?.frame.stage
  const covered = layer === 'back' && stage !== undefined && (stage.hidden || stage.fieldHidden)
  const darkening: CSSProperties | undefined =
    layer === 'back' && stage && !covered && stage.fade.evy > 0 ? { backgroundColor: `rgb(${rgbOf(stage.fade.color).join(' ')})`, opacity: stage.fade.evy / 16 } : undefined
  return (
    <>
      {covered && <span className="dn-bw dn-bw--black" aria-hidden="true" />}
      {layer === 'back' && <canvas ref={background} className="dn-bw dn-bw--background" aria-hidden="true" />}
      {darkening && <span className="dn-bw" style={darkening} aria-hidden="true" />}
      <canvas ref={canvas} className={`dn-bw dn-bw--${layer}`} aria-hidden="true" />
    </>
  )
}
