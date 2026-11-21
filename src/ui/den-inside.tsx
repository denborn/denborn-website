import { animate } from 'motion/mini'
import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react'
import { DEN_INSIDE } from '../data/sprites'
import { type Pixels, type Placement, type Rgb, caveInside, placeCave, rgbOf } from './cave'
import { DURATION, EASE } from './motion'
import { usePrefersReducedMotion } from './reduced-motion'

/** How many colours the den's rocks have, in the tokens `--dn-den-inside-0` and on. */
const RAMP_COLOURS = 6

/** The cave once made, for the visit: back on the list, it is drawn at once. */
let made: Pixels | undefined

/** Where a cave is drawn, on a screen of a size. */
interface Drawn {
  screen: { width: number; height: number }
  placed: Placement
}

/**
 * Where the cave was last drawn, on whichever screen of the den: the next one
 * starts from there, so that going from the list to the import screen and
 * back the cave does not jump (decision 334).
 */
let lastDrawn: Drawn | undefined

/**
 * Where the feet of the one shown are on the screen, in CSS pixels from its
 * top left corner: the middle of the bottom edge of the box that marks them.
 * Not where they are drawn at this moment: the one shown flies in with its
 * screen's pieces (decision 334), and is not where it stands until it has
 * come. So the box is read where it is drawn inside the piece that holds it,
 * which moves with it, and that piece where it is laid out on the screen,
 * which its flight does not change.
 */
function feetOf(ground: HTMLElement, screen: HTMLElement): { x: number; y: number } {
  const drawn = (): { x: number; y: number } => {
    const box = screen.getBoundingClientRect()
    const own = ground.getBoundingClientRect()
    return { x: own.left + own.width / 2 - box.left, y: own.bottom - box.top }
  }
  const holder = ground.offsetParent
  if (!(holder instanceof HTMLElement) || !(holder === screen || screen.contains(holder))) return drawn()
  const own = ground.getBoundingClientRect()
  const around = holder.getBoundingClientRect()
  let x = own.left + own.width / 2 - around.left - holder.clientLeft
  let y = own.bottom - around.top - holder.clientTop
  let at: HTMLElement = holder
  while (at !== screen) {
    x += at.offsetLeft
    y += at.offsetTop
    const parent = at.offsetParent
    // Laid out against something the screen does not hold: what is drawn is all there is to go by.
    if (!(parent instanceof HTMLElement) || !(parent === screen || screen.contains(parent))) return drawn()
    if (parent !== screen) {
      x += parent.clientLeft
      y += parent.clientTop
    }
    at = parent
  }
  return { x, y }
}

const samePlace = (one: Placement, other: Placement): boolean => one.pixel === other.pixel && one.left === other.left && one.top === other.top
const sameScreen = (one: Drawn, other: Drawn): boolean => one.screen.width === other.screen.width && one.screen.height === other.screen.height

/** The den's rocks at night, as the tokens have them; nothing if one of them cannot be read. */
function rampOf(element: Element): Rgb[] | undefined {
  const style = getComputedStyle(element)
  const ramp = Array.from({ length: RAMP_COLOURS }, (_, nth) => rgbOf(style.getPropertyValue(`--dn-den-inside-${String(nth)}`)))
  return ramp.every((colour) => colour !== undefined) ? ramp : undefined
}

function draw(canvas: HTMLCanvasElement, pixels: Pixels): void {
  const target = canvas.getContext('2d')
  if (!target) return
  const drawn = target.createImageData(pixels.width, pixels.height)
  drawn.data.set(pixels.data)
  target.putImageData(drawn, 0, 0)
}

export interface DenInsideProps {
  /**
   * Where the one shown stands: a box centred on its feet, its bottom edge
   * the line they stand on. The cave is moved to bring its own spot under it
   * (decision 257). Without it, the cave stays where the last screen of the
   * den had it, or fills the screen from its middle.
   */
  under?: HTMLElement | null | undefined
}

/**
 * The inside of the den, as the backdrop of a screen of `kind="den"`
 * (decisions 244, 253 and 257): Showdown's damp cave on its own pixels,
 * coloured as the den's own rocks at night (`cave.ts`), as large as just
 * covers the screen and moved to bring the oval its artist drew for a
 * Pokémon to stand on under the one shown, as far as covering allows; its
 * light falls there. It is made once and kept for the visit; nothing on it moves.
 * With no picture to be had the screen stays black.
 *
 * From one screen of the den to the next it starts where the last one had it;
 * moved to bring its spot under another place, it pans there, as a game's
 * camera does (decision 334). With reduced motion it is put there at once.
 */
export function DenInside({ under }: DenInsideProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const { url, width, height, spot } = DEN_INSIDE
  const reduced = usePrefersReducedMotion()

  // Before the screen is first painted, when it was made already: the stripes that bring the screen in open on it whole.
  useLayoutEffect(() => {
    const element = canvas.current
    if (!element) return
    if (made) {
      draw(element, made)
      return
    }
    let current = true
    const image = new Image()
    image.onload = () => {
      const ramp = rampOf(element)
      const scratch = document.createElement('canvas')
      scratch.width = image.naturalWidth
      scratch.height = image.naturalHeight
      const source = scratch.getContext('2d', { willReadFrequently: true })
      if (!current || !ramp || !source) return
      source.drawImage(image, 0, 0)
      const served = source.getImageData(0, 0, scratch.width, scratch.height)
      made = caveInside({ data: served.data, width: served.width, height: served.height }, { width, height }, ramp, spot)
      draw(element, made)
    }
    image.src = url
    return () => {
      current = false
    }
  }, [url, width, height, spot])

  // Where it is drawn: read from the screen and from where the one shown stands, again whenever either changes size. With no one
  // shown, where the last screen of the den had it, when that screen was the same size. Until the screen is first measured, a frame
  // after it is there, it is where the last screen of the den had it: drawn nowhere, it would fill the screen, squeezed whole into it.
  const [drawn, setDrawn] = useState<Drawn | undefined>(() => lastDrawn)
  useLayoutEffect(() => {
    const screen = canvas.current?.parentElement
    if (!screen) return
    const place = (): void => {
      const box = screen.getBoundingClientRect()
      const size = { width: box.width, height: box.height }
      const feet = under ? feetOf(under, screen) : undefined
      const kept = !feet && lastDrawn && sameScreen(lastDrawn, { screen: size, placed: lastDrawn.placed }) ? lastDrawn.placed : undefined
      const next: Drawn = { screen: size, placed: kept ?? placeCave(size, { width, height }, spot, feet) }
      lastDrawn = next
      setDrawn((was) => (was && sameScreen(was, next) && samePlace(was.placed, next.placed) ? was : next))
    }
    const observer = new ResizeObserver(place)
    observer.observe(screen)
    if (under) observer.observe(under)
    return () => observer.disconnect()
  }, [under, width, height, spot])

  // From where it was drawn, on this screen or on the den's screen before it, to where it is drawn now: it pans and zooms there.
  const shown = useRef(drawn)
  useLayoutEffect(() => {
    const element = canvas.current
    if (!element || !drawn) return
    const from = shown.current
    shown.current = drawn
    if (reduced || !from || !sameScreen(from, drawn) || samePlace(from.placed, drawn.placed)) return
    const was = from.placed
    const now = drawn.placed
    const away = `translate(${was.left - now.left}px, ${was.top - now.top}px) scale(${was.pixel / now.pixel})`
    const pan = animate(element, { transform: [away, 'none'] }, { duration: DURATION.move, ease: EASE.out })
    // Moved again before it got there: it starts again from where it was drawn last.
    return () => pan.cancel()
  }, [drawn, reduced])

  const placed = drawn?.placed
  const style: CSSProperties | undefined = placed && { width: width * placed.pixel, height: height * placed.pixel, left: placed.left, top: placed.top }
  return <canvas ref={canvas} className="dn-den-inside" width={width} height={height} style={style} aria-hidden="true" />
}
