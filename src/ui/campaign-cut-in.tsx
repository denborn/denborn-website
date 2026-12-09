import { AnimatePresence, motion, usePresence } from 'motion/react'
import { type CSSProperties, useEffect } from 'react'
import { CAMPAIGN_CUTSCENES, type ScreenPlace, cutsceneAt } from '../data/cutscenes'
import { DS_WIDTH, useDsUnit } from './Screen'
import { CUT_IN, awayBy, barFrom, panelDelay, titleAt, titleDelay, titleOf } from './cut-in'
import { EASE } from './motion'
import { usePrefersReducedMotion } from './reduced-motion'

export interface CutscenePanelProps {
  /** One of the cutscenes the app has (src/data/cutscenes.ts). None, or one this version of the app does not have: an empty frame. */
  cutscene: string | undefined
  /** DS pixels per pixel of the picture. */
  scale?: number
}

/**
 * A panel's size on the screen, in CSS pixels, and the edge or corner of the screen it sits at. A panel was drawn for a
 * place on a screen 256 pixels wide: it is drawn to the screen's own measure, a DS pixel to a pixel exactly, and not on whole
 * pixels of the device as a sprite is, which would make it a quarter too large or too small for its place on some screens.
 */
function usePanel(cutscene: string | undefined, scale: number): { width: number; height: number; sits: ScreenPlace; style: CSSProperties | undefined } {
  const pixel = useDsUnit() * scale
  const panel = cutsceneAt(cutscene)
  if (!panel) return { width: CUT_IN.blank.width * pixel, height: CUT_IN.blank.height * pixel, sits: CUT_IN.blank.sits, style: undefined }
  const { cell, columns, panels, url } = CAMPAIGN_CUTSCENES
  return {
    width: panel.width * pixel,
    height: panel.height * pixel,
    sits: panel.sits,
    style: {
      backgroundImage: `url(${url})`,
      backgroundSize: `${cell.width * columns * pixel}px ${cell.height * Math.ceil(panels.length / columns) * pixel}px`,
      backgroundPosition: `${-panel.x * pixel}px ${-panel.y * pixel}px`,
    },
  }
}

/**
 * A cutscene's panel (decisions 573 and 574), a DS pixel to a pixel: one of
 * the games' own, cut from the sheet the owner supplied. A campaign
 * with none has an empty frame, Denborn's own. Decoration: the campaign is
 * named beside it.
 */
export function CutscenePanel({ cutscene, scale = 1 }: CutscenePanelProps) {
  const { width, height, style } = usePanel(cutscene, scale)
  return <span className={`dn-cutscene${style ? '' : ' dn-cutscene--blank'}`} style={{ width, height, ...style }} aria-hidden="true" />
}

/** The campaign a cut-in is of. */
export interface CutInOf {
  /** Tells it from another: when it changes, the one shown leaves and the next comes. */
  id: string
  name: string
  /** Its cutscenes, in the order they are drawn and come in (decision 594); none for the empty panel. */
  cutscenes: readonly string[]
}

export interface CampaignCutInProps {
  /** The campaign shown; nothing for none. */
  shown: CutInOf | undefined
  /** Nothing moves: it is there, and gone, at once (reduced motion, or the Options' switch). */
  still?: boolean
}

/**
 * A campaign's cutscenes and its name over the top screen (decisions 573 and
 * 594): on the campaigns' carousel when one is shown, over a campaign's own
 * pages, and on a player's device while a character is chosen for it. Each
 * panel sits against the edge or the corner of the screen the games drew it
 * for, its unbordered sides on the screen's own, and slides in from that side
 * (decision 585); several come one after the other, in their order, a later
 * one over an earlier one where two meet. A campaign with none has the empty
 * panel. The name is its title, in the manner of Persona 5's menus and of
 * neo-brutalism (decision 592): its lines on slanted bars, one over the
 * other, the first red, then ink and paper, each in a thick rim with a hard
 * shadow, shot in from the left and from the right by turns; across the
 * bottom of the screen or, under panels that sit there, across its top. It
 * comes and goes by itself, since the screen it is on carries on from page
 * to page and is given no move by the frame. Decoration, hidden from
 * assistive technology: the bottom screen says which campaign it is.
 */
export function CampaignCutIn({ shown, still = false }: CampaignCutInProps) {
  const reduced = usePrefersReducedMotion()
  const fixed = still || reduced
  return (
    <div className="dn-cut-in" aria-hidden="true">
      <AnimatePresence initial={!fixed}>{shown && <CutIn key={shown.id} of={shown} fixed={fixed} />}</AnimatePresence>
    </div>
  )
}

interface CutInProps {
  of: CutInOf
  fixed: boolean
}

/** A DS screen's height, in DS pixels: three quarters of its width. */
const DS_HEIGHT = (DS_WIDTH * 3) / 4

/** What names the empty panel among the panels of a cut-in: no cutscene has an empty id. */
const BLANK = ''

function CutIn({ of, fixed }: CutInProps) {
  const unit = useDsUnit()
  const [here, gone] = usePresence()
  // With nothing to move it out, it is taken away at once.
  useEffect(() => {
    if (!here && fixed) gone()
  }, [here, gone, fixed])

  // The cutscenes the app has, each once; with none of them, the empty panel.
  const known = [...new Set(of.cutscenes)].flatMap((id) => {
    const panel = cutsceneAt(id)
    return panel ? [{ id, sits: panel.sits }] : []
  })
  const panels = known.length > 0 ? known : [{ id: BLANK, sits: CUT_IN.blank.sits }]
  const at = titleAt(panels.map((panel) => panel.sits))
  // The title leaves the way the first panel goes.
  const away = awayBy(panels[0]?.sits ?? CUT_IN.blank.sits)
  const { lines, size } = titleOf(of.name)

  return (
    <>
      {/* A panel added while the campaign is shown slides in by itself, and one taken off slides out: a campaign being made. */}
      <AnimatePresence>
        {panels.map((panel, index) => (
          <Panel key={panel.id} cutscene={panel.id === BLANK ? undefined : panel.id} delay={panelDelay(index)} here={here} fixed={fixed} onOut={() => gone?.()} />
        ))}
      </AnimatePresence>
      <motion.p
        // Another place is another title: it is shot in anew there.
        key={at}
        className={`dn-cut-in__title dn-cut-in__title--${at}`}
        style={{ fontSize: `calc(${size} * var(--dn-t))` }}
        animate={here ? { x: 0, y: 0 } : { x: away.x * DS_WIDTH * unit, y: away.y * DS_HEIGHT * unit, transition: { duration: CUT_IN.go, ease: EASE.in } }}
      >
        {lines.map((line, index) => (
          // What is shot in is round the bar: the bar keeps its own slant.
          <motion.span
            key={index}
            className="dn-cut-in__line"
            initial={fixed ? false : { x: (barFrom(index) === 'left' ? -1 : 1) * DS_WIDTH * unit }}
            animate={{ x: 0, transition: { duration: CUT_IN.bar, delay: titleDelay(panels.length) + index * CUT_IN.barAfter, ease: EASE.snap } }}
          >
            <span className="dn-cut-in__bar">{line}</span>
          </motion.span>
        ))}
      </motion.p>
    </>
  )
}

interface PanelProps {
  cutscene: string | undefined
  /** How long after the first panel it starts to come in. */
  delay: number
  /** The cut-in it is of is still shown: once it is not, every panel leaves. */
  here: boolean
  fixed: boolean
  /** Told once it is out of the screen with its cut-in. */
  onOut: () => void
}

/** One panel of a cut-in, against its edge or its corner of the screen: it slides in from its side, and out by it. */
function Panel({ cutscene, delay, here, fixed, onOut }: PanelProps) {
  const { width, height, sits } = usePanel(cutscene, 1)
  const away = awayBy(sits)
  const out = { x: away.x * width, y: away.y * height }
  const leaving = { ...out, transition: { duration: fixed ? 0 : CUT_IN.go, ease: EASE.in } }
  return (
    <motion.div
      className={`dn-cut-in__panel dn-cut-in__panel--${sits}`}
      initial={fixed ? false : out}
      animate={here ? { x: 0, y: 0, transition: { duration: CUT_IN.come, delay, ease: EASE.out } } : leaving}
      exit={leaving}
      onAnimationComplete={() => {
        if (!here) onOut()
      }}
    >
      <CutscenePanel cutscene={cutscene} />
    </motion.div>
  )
}
