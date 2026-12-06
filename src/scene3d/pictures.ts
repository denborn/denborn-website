/**
 * A Pokémon's battle picture made into the frames the 2.5D scene draws: an animated GIF frame by frame (gif.ts), a still
 * PNG (a form nothing animates, decision 421) as one frame.
 */
import { decodeGif } from './gif'

export interface PictureFrames {
  width: number
  height: number
  frames: { image: ImageBitmap; delay: number }[]
}

export async function pictureFrames(url: string): Promise<PictureFrames> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`The picture ${url} could not be loaded (${String(response.status)})`)
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (!url.endsWith('.gif')) {
    const image = await createImageBitmap(new Blob([bytes]))
    return { width: image.width, height: image.height, frames: [{ image, delay: 1000 }] }
  }
  const gif = decodeGif(bytes)
  const frames = await Promise.all(gif.frames.map(async (frame) => ({ image: await createImageBitmap(new ImageData(frame.pixels, gif.width, gif.height)), delay: frame.delay })))
  return { width: gif.width, height: gif.height, frames }
}
