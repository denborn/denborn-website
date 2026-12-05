/**
 * A sheet's hue shifted as the fan project's animations ask (an animation's
 * `hue`, in degrees). Essentials loads such a sheet shifted by its engine,
 * mkxp-z, which takes each pixel into hue, saturation and value, turns its
 * hue by that many degrees and brings it back, leaving its alpha (mkxp-z's
 * `Bitmap#hueChange` and `shader/hue.frag`, read on its `dev` branch on
 * 2026-12-05; none of its code taken). The same is done here once, when the
 * artwork is pinned.
 */
import type { Picture } from './png.ts'

export function hueShifted(picture: Picture, degrees: number): Picture {
  const turn = (((degrees % 360) + 360) % 360) / 360
  const pixels = new Uint8Array(picture.pixels)
  if (turn === 0) return { ...picture, pixels }
  for (let at = 0; at < pixels.length; at += 4) {
    const [hue, saturation, value] = toHsv((pixels[at] ?? 0) / 255, (pixels[at + 1] ?? 0) / 255, (pixels[at + 2] ?? 0) / 255)
    const [red, green, blue] = fromHsv((hue + turn) % 1, saturation, value)
    pixels[at] = Math.round(red * 255)
    pixels[at + 1] = Math.round(green * 255)
    pixels[at + 2] = Math.round(blue * 255)
  }
  return { ...picture, pixels }
}

/** Hue (0 to 1), saturation and value of a colour whose channels are 0 to 1. */
function toHsv(red: number, green: number, blue: number): [number, number, number] {
  const max = Math.max(red, green, blue)
  const spread = max - Math.min(red, green, blue)
  if (spread === 0) return [0, 0, max]
  const sector = max === red ? (green - blue) / spread + (green < blue ? 6 : 0) : max === green ? (blue - red) / spread + 2 : (red - green) / spread + 4
  return [sector / 6, spread / max, max]
}

function fromHsv(hue: number, saturation: number, value: number): [number, number, number] {
  const channel = (offset: number): number => {
    const k = (offset + hue * 6) % 6
    return value - value * saturation * Math.max(0, Math.min(k, 4 - k, 1))
  }
  return [channel(5), channel(3), channel(1)]
}
