import { AnimatePresence, MotionConfig, motion, useIsPresent } from 'motion/react'
import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef } from 'react'
import { sound } from '../sound/sound'
import { DURATION, EASE } from './motion'

export interface PopupProps {
  /** Whether it is over the screen. */
  open: boolean
  /** What it says or asks, in large letters: its name for assistive technology. */
  title: ReactNode
  /** What Escape does: the safe answer. Left out, Escape does nothing: a popup that only waits. */
  onEscape?: (() => void) | undefined
  /**
   * It came by itself, not after a press: the focus goes to its box and not
   * to its first key, so that a key held ready answers nothing. It is read
   * out all the same.
   */
  unasked?: boolean
  /** Its keys, along its bottom: the safe answer the one put forward. */
  keys?: ReactNode
  /** What it says under its title, smaller. */
  children?: ReactNode
}

/** What can take the focus inside a popup. */
const TAKES_FOCUS = 'button:not(:disabled), a[href], [tabindex="0"]'

/**
 * A popup over a screen (decisions 359, 363 and 366): a box in the screen's
 * middle that asks or says one thing, over a shade that darkens what was
 * there, as the games' question boxes come over what is being played. It is a
 * dialog: the focus goes into it and stays, and goes back to what opened it.
 * It is put on the screen after what it covers, which its owner marks `inert`
 * for as long as it is open; it never leaves its screen, so the frame's
 * stripes pass over it as over everything else. The shade comes in three hard
 * steps and the box springs out of its middle; with reduced motion both are
 * there at once.
 */
export function Popup({ open, ...box }: PopupProps) {
  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>{open && <PopupBox {...box} />}</AnimatePresence>
    </MotionConfig>
  )
}

function PopupBox({ title, onEscape, unasked = false, keys, children }: Omit<PopupProps, 'open'>) {
  const box = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const present = useIsPresent()

  // The focus goes in as it comes: to its first key, or to the box itself when it came unasked or has no key. One asked for
  // again while it was going comes back without being made anew: the focus goes in then too.
  const opener = useRef<HTMLElement>(undefined)
  useEffect(() => {
    if (!present) return
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : undefined
    const first = unasked ? undefined : box.current?.querySelector<HTMLElement>('[data-popup-first]') ?? box.current?.querySelector<HTMLElement>(TAKES_FOCUS)
    ;(first ?? box.current)?.focus({ preventScroll: true })
  }, [present, unasked])
  // It goes back as the popup starts to go, to what opened it if that is still there and may be reached.
  useEffect(() => {
    const back = opener.current
    if (!present && back?.isConnected && !back.closest('[inert]')) back.focus({ preventScroll: true })
  }, [present])
  // Heard as it comes and as it goes, as the games' boxes are (decision 440).
  useEffect(() => sound.cue({ cue: present ? 'open' : 'close' }), [present])

  const key = (event: KeyboardEvent<HTMLDialogElement>): void => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onEscape?.()
      return
    }
    if (event.key !== 'Tab') return
    // Tab goes round inside the popup; with nothing in it to go to, it stays on the box.
    const offered = [...event.currentTarget.querySelectorAll<HTMLElement>(TAKES_FOCUS)]
    const first = offered[0]
    const last = offered.at(-1)
    if (!first || !last) {
      event.preventDefault()
      return
    }
    if (event.shiftKey && (document.activeElement === first || document.activeElement === event.currentTarget)) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    // One that is going is out of reach at once, for a finger, a keyboard and a screen reader: only its picture is left to move.
    <div className="dn-popup" inert={!present} aria-hidden={present ? undefined : true}>
      <motion.span className="dn-popup__shade" aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: SHADE }} exit={{ opacity: 0, transition: SHADE }} />
      <motion.dialog
        ref={box}
        open
        className="dn-popup__box"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={key}
        initial={{ scale: 0.4 }}
        animate={{ scale: 1, transition: { duration: DURATION.move, ease: EASE.snap } }}
        exit={{ scale: 0, transition: { duration: DURATION.quick, ease: EASE.in } }}
      >
        <p id={titleId} className="dn-popup__title dn-text-shadow" role={unasked ? 'status' : undefined}>
          {title}
        </p>
        {children !== undefined && <div className="dn-popup__text">{children}</div>}
        {keys !== undefined && <div className="dn-popup__keys">{keys}</div>}
      </motion.dialog>
    </div>
  )
}

/** The shade comes and goes in three hard steps, as a game darkens a screen: never as one even fade. */
const SHADE = { duration: DURATION.quick, ease: (progress: number): number => Math.min(1, Math.ceil(progress * 3) / 3) }

/**
 * Three dots that come one after the other after a word that waits
 * ("WAITING FOR APPROVAL", decision 359): none, one, two, three, and again.
 * They keep their room, so that the word does not move; with reduced motion
 * all three stand. Decorative: the word itself is what is read out.
 */
export function WaitingDots() {
  return (
    <span className="dn-waiting-dots" aria-hidden="true">
      <span>.</span>
      <span>.</span>
      <span>.</span>
    </span>
  )
}
