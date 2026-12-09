import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { type KeyboardEvent, type PointerEvent, type ReactNode, useId, useRef } from 'react'
import { useDsUnit } from '../Screen'
import { ArrowButton } from '../controls'
import { DURATION, EASE } from '../motion'
import { ScrollingText } from '../scrolling-text'
import { Flap } from './flap'

/** One of the options a carousel goes round. */
export interface CarouselOption {
  /** What tells it from the others. */
  id: string
  /** Its name, on the bar under its picture: what its key is called. */
  name: string
  /** What it would open now, in a line under its name, when there is something to say. */
  hint?: string | undefined
  /** Its picture, large. */
  picture: ReactNode
}

export interface OptionCarouselProps {
  /** What the options are, read out. */
  label: string
  options: readonly CarouselOption[]
  /** The one shown; the first when it is not among them. */
  shown: string | undefined
  /** The side the one shown came in from: 1 the right, when going on; -1 the left, when going back. */
  direction: 1 | -1
  /** Nothing moves by itself: the arrows do not nudge and the picture does not bob. */
  still: boolean
  /** What the two arrows are called. */
  labels: { previous: string; next: string }
  onPrevious: () => void
  onNext: () => void
  /** Opens the one shown. */
  onOpen: (id: string) => void
}

/** How far across the key a finger or the mouse is dragged before the carousel turns, in DS pixels: as far as the list's showcase (decision 258). */
const DRAG = 24
/** How far beside its place a picture comes from and goes to, in DS pixels: out of the slab it stands on. */
const ASIDE = 96

/**
 * The options of a session's hub, one shown large at a time (decision 360),
 * as the list of characters shows one character at a time: its picture on the
 * Pokédex's slab between two arrows, its name on a lit bar under it, and
 * under that, across the screen, what it would open now. The arrows, a drag across it and the
 * left and right keys go round the options; a press on the one shown opens
 * it. Another shown, the picture there leaves by the side away from where the
 * next comes in, and the name turns as a flap does. With reduced motion both
 * are replaced at once.
 */
export function OptionCarousel({ label, options, shown, direction, still, labels, onPrevious, onNext, onOpen }: OptionCarouselProps) {
  const unit = useDsUnit()
  const hintId = useId()
  const current = options.find((option) => option.id === shown) ?? options[0]
  const several = options.length > 1
  // A drag across the key turns the carousel; the press that ends it is then no press on the key.
  const drag = useRef<{ x: number; turned: boolean }>(undefined)
  const turned = useRef(false)
  const down = (event: PointerEvent<HTMLButtonElement>): void => {
    drag.current = { x: event.clientX, turned: false }
    turned.current = false
  }
  const move = (event: PointerEvent<HTMLButtonElement>): void => {
    const held = drag.current
    if (!held || held.turned || !several) return
    const across = event.clientX - held.x
    if (Math.abs(across) < DRAG * unit) return
    held.turned = true
    turned.current = true
    // Dragged to the left, the next one comes from the right.
    if (across < 0) onNext()
    else onPrevious()
  }
  const up = (): void => {
    drag.current = undefined
  }
  const key = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (!several) return
    if (event.key === 'ArrowRight') onNext()
    else if (event.key === 'ArrowLeft') onPrevious()
    else return
    event.preventDefault()
  }
  if (!current) return null
  const aside = ASIDE * unit
  return (
    <div className={`dn-options${still ? ' dn-options--still' : ''}`} role="group" aria-label={label}>
      {several && <ArrowButton way="previous" label={labels.previous} onClick={onPrevious} />}
      <button
        type="button"
        className="dn-options__key"
        aria-describedby={current.hint === undefined ? undefined : hintId}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={key}
        onClick={() => {
          if (turned.current) turned.current = false
          else onOpen(current.id)
        }}
      >
        <span className="dn-dex-slab dn-options__slab" aria-hidden="true">
          <MotionConfig reducedMotion="user">
            <AnimatePresence initial={false} custom={direction}>
              <motion.span
                key={current.id}
                className="dn-options__picture"
                custom={direction}
                variants={{
                  from: (way: 1 | -1) => ({ x: way * aside }),
                  here: { x: 0, transition: { duration: DURATION.move, ease: EASE.snap } },
                  gone: (way: 1 | -1) => ({ x: -way * aside, transition: { duration: DURATION.quick, ease: EASE.in } }),
                }}
                initial="from"
                animate="here"
                exit="gone"
              >
                <span className="dn-options__bob">{current.picture}</span>
              </motion.span>
            </AnimatePresence>
          </MotionConfig>
        </span>
        <span className="dn-dex-bar dn-dex-bar--lit dn-options__name">
          {/* A name too long for its bar goes by (decision 254): a campaign's may be sixty letters. */}
          <Flap shown={current.id}>
            <ScrollingText text={current.name} still={still} />
          </Flap>
        </span>
      </button>
      {several && <ArrowButton way="next" label={labels.next} onClick={onNext} />}
      {/* Under the arrows too: as wide as the screen, so that a sentence fits it on the narrowest phone, where the arrows are wider. */}
      <p id={hintId} className="dn-options__hint dn-text-outline">
        {current.hint !== undefined && <Flap shown={`${current.id} ${current.hint}`}>{current.hint}</Flap>}
      </p>
    </div>
  )
}
