import { type CSSProperties, useEffect, useRef, useState } from 'react'
import {
  APP_EMBLEM,
  type BattleSpriteOptions,
  MISSING_SPRITE_URL,
  type SheetCell,
  battleSpriteUrl,
  type MenuPokemon,
  categoryIconCell,
  itemIconCell,
  menuPokemonCell,
  pokemonIconCell,
} from '../data/sprites'
import type { ItemIcon, SpriteSource } from '../data/types'
import { boxScale, gen5Box, snapScale } from './pixel'
import { useDsUnit, usePixelScale, useScreenMetrics } from './Screen'
import { usePrefersReducedMotion } from './reduced-motion'

export interface PokemonSpriteProps extends BattleSpriteOptions {
  species: SpriteSource
  /** The Pokémon's name, read out; shown only if no picture at all can be. */
  name: string
  /** Size in DS pixels per sprite pixel: 1 is as large as on the DS. */
  scale?: number
  /** Stops the sprite's own animation on the frame it is showing. */
  frozen?: boolean
  /** True when text next to the sprite already names the Pokémon. */
  decorative?: boolean
  /** Called with the picture's own size, in its own pixels, once it is there to show: MissingNo.'s when it stands in. */
  onSize?: (size: { width: number; height: number }) => void
  /**
   * The room it is drawn in, in DS pixels: a picture too large for it is drawn smaller to fit, never cut. Left out, the
   * largest of Black and White's own sprites at its scale (`GEN5_SPRITE_BOX`), which theirs all fit; `own`, its own size
   * whatever it is, for a caller that fits it itself.
   */
  room?: { width: number; height: number } | 'own' | undefined
  /** Drawn at its exact size rather than on whole device pixels, its pixels then not all one width: for a box it must stay inside. */
  exact?: boolean
}

/**
 * A Pokémon's animated battle sprite, drawn so that its pixels stay square.
 * It stands still when asked to, and for anyone who prefers reduced motion.
 * When its sprite is not there (the artwork has none, or the device has not
 * fetched it yet), MissingNo. stands in its place (decision 181), mirrored
 * for a Pokémon seen from behind (decision 188); the name it is read out by
 * stays the Pokémon's own.
 */
export function PokemonSprite({ species, name, scale = 1, frozen = false, decorative = false, back, female, onSize, room, exact = false }: PokemonSpriteProps) {
  const { unit, ratio } = useScreenMetrics()
  const still = usePrefersReducedMotion() || frozen
  const options: BattleSpriteOptions = {}
  if (back !== undefined) options.back = back
  if (female !== undefined) options.female = female
  const own = battleSpriteUrl(species, options)
  /** The pictures that could not be loaded. */
  const [failed, setFailed] = useState<readonly string[]>([])
  const standIn = own === undefined || failed.includes(own)
  const url = standIn ? MISSING_SPRITE_URL : own
  const image = useRef<HTMLImageElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  // Remembered per file, so that a change of sprite never shows the old one's size.
  const [loaded, setLoaded] = useState<{ url: string; width: number; height: number } | null>(null)
  const size = loaded?.url === url ? loaded : null
  const box = room === 'own' ? undefined : (room ?? gen5Box(scale))
  const fitted = size && box ? boxScale(scale, size, box) : scale
  const factor = exact ? fitted * unit : snapScale(fitted, unit, ratio)

  // A GIF cannot be paused: to hold it still, its current frame is copied to a canvas shown in its place.
  useEffect(() => {
    if (!still || !size || !canvas.current || !image.current) return
    canvas.current.width = size.width
    canvas.current.height = size.height
    canvas.current.getContext('2d')?.drawImage(image.current, 0, 0)
  }, [still, size])

  // Not even MissingNo. could be shown: the name is, so that nothing is lost.
  if (failed.includes(MISSING_SPRITE_URL)) {
    return <span className="dn-sprite dn-sprite--missing">{name}</span>
  }
  const drawn: CSSProperties = size ? { width: size.width * factor, height: size.height * factor } : { visibility: 'hidden' }
  const fill: CSSProperties = { width: '100%', height: '100%' }
  return (
    <span className={`dn-sprite${standIn && back ? ' dn-sprite--mirrored' : ''}`} style={drawn} role={decorative ? undefined : 'img'} aria-label={decorative ? undefined : name}>
      <img
        ref={image}
        className="dn-sprite"
        src={url}
        alt=""
        style={{ ...fill, display: still ? 'none' : 'block' }}
        draggable={false}
        onLoad={(event) => {
          const { naturalWidth: width, naturalHeight: height } = event.currentTarget
          setLoaded({ url, width, height })
          onSize?.({ width, height })
        }}
        onError={() => setFailed((before) => (before.includes(url) ? before : [...before, url]))}
      />
      <canvas ref={canvas} className="dn-sprite" style={{ ...fill, display: still ? 'block' : 'none' }} aria-hidden="true" />
    </span>
  )
}

export interface IconProps {
  /** Size in DS pixels per icon pixel: 1 is as large as on the DS. */
  scale?: number
  /** Spoken name. Leave it out when text next to the icon already says it. */
  label?: string | undefined
}

/** One cell of an icon sheet, each of its pixels `pixel` CSS pixels wide. */
function SheetIcon({ cell, pixel, label }: { cell: SheetCell; pixel: number; label?: string | undefined }) {
  const style: CSSProperties = {
    width: cell.width * pixel,
    height: cell.height * pixel,
    backgroundImage: `url(${cell.url})`,
    backgroundPosition: `${-cell.x * pixel}px ${-cell.y * pixel}px`,
    backgroundSize: `${cell.sheetWidth * pixel}px auto`,
  }
  return <span className="dn-icon" style={style} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} />
}

/** One cell of an icon sheet, enlarged so that its pixels stay square. */
function CellIcon({ cell, scale = 1, label }: IconProps & { cell: SheetCell }) {
  return <SheetIcon cell={cell} pixel={usePixelScale(scale)} label={label} />
}

/**
 * The app's emblem, as the DS showed a game's icon in its menu: the ball,
 * rocking left and right, then resting. With reduced motion it stays upright.
 */
export function AppEmblem({ scale = 1, label }: IconProps) {
  const factor = usePixelScale(scale)
  const width = APP_EMBLEM.width * factor
  const height = APP_EMBLEM.height * factor
  const style = {
    width,
    height,
    backgroundImage: `url(${APP_EMBLEM.url})`,
    backgroundSize: `${width * APP_EMBLEM.frames}px ${height}px`,
    '--dn-emblem-pose': `${width}px`,
  } as CSSProperties
  return <span className="dn-emblem" style={style} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} />
}

/** A Pokémon's small menu icon, by Pokédex number. */
export function PokemonIcon({ num, ...rest }: IconProps & { num: number }) {
  return <CellIcon cell={pokemonIconCell(num)} {...rest} />
}

/**
 * A Pokémon's small menu icon at exactly `scale` DS pixels to a pixel of its
 * own, not held to whole device pixels: the same size on every screen, as
 * the main menu's Pokémon are (decision 232). Decorative.
 */
export function PokemonIconAt({ num, scale }: { num: number; scale: number }) {
  return <SheetIcon cell={pokemonIconCell(num)} pixel={scale * useDsUnit()} />
}

/**
 * A Pokémon of the main menu: its drawing alone, without the empty part of its
 * cell, at exactly `scale` DS pixels per pixel of the drawing. Unlike the
 * other icons it is not held to whole device pixels: the nearest whole size
 * made it a third larger on one screen than on another, and the owner had it
 * look the same on every screen (decision 232). Where a drawing's pixel is not
 * a whole number of the device's, its pixels are not all one width.
 */
export function MenuPokemonIcon({ pokemon, scale }: { pokemon: MenuPokemon; scale: number }) {
  return <SheetIcon cell={menuPokemonCell(pokemon)} pixel={scale * useDsUnit()} />
}

/** An item's icon. */
export function ItemIconImage({ icon, ...rest }: IconProps & { icon: ItemIcon }) {
  return <CellIcon cell={itemIconCell(icon)} {...rest} />
}

/** The games' move-category label. `compact` shows its symbol alone. */
export function CategoryIcon({ category, compact = false, ...rest }: IconProps & { category: 'Physical' | 'Special' | 'Status'; compact?: boolean }) {
  return <CellIcon cell={categoryIconCell(category, compact)} {...rest} />
}

export interface TypeLabelProps {
  /** The type's English name, as in the data pack: it picks the colour. */
  type: string
  /** The word shown, in the app's language. */
  text: string
}

/**
 * A type's label, drawn by the app in the type's colours with its name in the
 * app's language (the games' own labels are images, in one language each).
 */
export function TypeLabel({ type, text }: TypeLabelProps) {
  const id = type.toLowerCase()
  const style = { '--dn-type-fill': `var(--dn-type-${id})`, '--dn-type-shade': `var(--dn-type-${id}-shade)` } as CSSProperties
  return (
    <span className="dn-type" style={style}>
      {text}
    </span>
  )
}
