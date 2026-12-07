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

/** How long a picture's file is waited for before it is taken as one that cannot come, as when sprites are kept ahead. */
const FETCH_TIMEOUT_MS = 20_000

/**
 * Each picture as first made, kept for every scene after: a fight's scene built again, or the next fight's, finds it here
 * (decision 526). One that could not be made is tried again the next time it is asked for.
 */
const made = new Map<string, Promise<PictureFrames>>()

export function pictureFrames(url: string): Promise<PictureFrames> {
  const known = made.get(url)
  if (known) return known
  const making = framesOf(url)
  made.set(url, making)
  making.catch(() => {
    if (made.get(url) === making) made.delete(url)
  })
  return making
}

async function framesOf(url: string): Promise<PictureFrames> {
  const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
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
