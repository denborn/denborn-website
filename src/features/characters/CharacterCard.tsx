import { AnimatePresence, MotionConfig, type Variants, motion } from 'motion/react'
import type { ReactNode } from 'react'
import { ScrollingText, TypeLabel } from '../../ui'
import { DURATION, EASE, SCREEN } from '../../ui/motion'

/** One figure of a character, as each of its two copies has it, written out: none for a copy that cannot be read. */
export interface ComparedFigure {
  label: string
  here: string
  coming: string
}

/** One figure of what the card tells of, written out. */
export interface ToldFigure {
  label: string
  value: string
}

/**
 * What the card tells: a character; the two copies of one thing, the one kept
 * here and the one coming in (decision 335); the figures of one thing that is
 * no character (a campaign read from its file, decision 584); or a sentence
 * where there is none to tell of (none kept, one that cannot be read).
 */
export type CardFace =
  | {
      kind: 'compare'
      name: string
      dead?: string | undefined
      /** The two columns' heads: the copy kept here, then the one coming in. */
      columns: readonly [here: string, coming: string]
      figures: readonly ComparedFigure[]
    }
  | { kind: 'figures'; name: string; figures: readonly ToldFigure[] }
  | {
      kind: 'character'
      level: number
      name: string
      species: string
      /** Its types: the English name picks the colour, the word is in the app's language. */
      types: readonly { type: string; text: string }[]
      campaign: string
      /** Said in words on a dark plate beside its name, as on its sheet (decision 104). */
      dead?: string | undefined
    }
  | { kind: 'said'; text: string }

export interface CharacterCardProps {
  /** What tells this face from the next: another one slides in. */
  id: string
  face: CardFace
  /** The side the next face comes in from: 1 the right, -1 the left. */
  direction: 1 | -1
  /** The word before the level: Lv. or N. */
  levelLabel: string
  /** Nothing moves by itself: a campaign too long for its plate is cut, not going by. */
  still: boolean
}

/**
 * Each line goes out by the side away from where the next character comes in,
 * then the next one's lines come in from that side, one after the other, as a
 * screen's pieces do: the old lines are gone before the new ones come.
 */
const LINE: Variants = {
  away: (direction: number) => ({ x: `${direction * 110}%` }),
  here: { x: 0, transition: { duration: DURATION.move, ease: EASE.out } },
  gone: (direction: number) => ({ x: `${-direction * 110}%`, transition: { duration: DURATION.quick, ease: EASE.in } }),
}

const LINES: Variants = {
  here: { transition: { delayChildren: DURATION.quick, staggerChildren: SCREEN.piece } },
  gone: { transition: { staggerChildren: SCREEN.pieceOut } },
}

/**
 * What is told of the character shown (decision 241), as a small sheet in a
 * game's text box: its name on a band, as on a summary screen, then its
 * level and its species, its types each half the width, and its campaign
 * across the whole width, going by inside its plate when it is too long for
 * it (decision 254). Two copies of one character have their name, then a
 * table of their figures side by side (decision 335); a campaign read from
 * its file has its name, then its figures. Another character shown, the
 * lines go out by one side and the next one's come in from the other, line
 * after line, as a screen's pieces do. With reduced motion they change at
 * once. What it says is read out when it changes.
 */
export function CharacterCard({ id, face, direction, levelLabel, still }: CharacterCardProps) {
  if (face.kind === 'said') return <Card id={id} direction={direction} lines={[{ line: 'said', shows: <p className="dn-summary__said">{face.text}</p> }]} />
  const dead = face.kind === 'figures' ? undefined : face.dead
  const head = {
    line: 'name',
    shows: (
      <p className="dn-summary__head dn-text-shadow">
        <span className="dn-summary__name">{face.name}</span>
        {dead && <span className="dn-status dn-summary__dead">{dead}</span>}
      </p>
    ),
  }
  if (face.kind === 'figures') {
    const figures = (
      <table className="dn-summary__compare">
        <tbody>
          {face.figures.map((figure) => (
            <tr key={figure.label}>
              <th scope="row">{figure.label}</th>
              <td>{figure.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    )
    return <Card id={id} direction={direction} lines={[head, { line: 'figures', shows: figures }]} />
  }
  if (face.kind === 'compare') {
    const [here, coming] = face.columns
    const figures = (
      <table className="dn-summary__compare">
        <thead>
          <tr>
            <td />
            <th scope="col">{here}</th>
            <th scope="col">{coming}</th>
          </tr>
        </thead>
        <tbody>
          {face.figures.map((figure) => (
            <tr key={figure.label}>
              <th scope="row">{figure.label}</th>
              <td>{figure.here}</td>
              <td>{figure.coming}</td>
            </tr>
          ))}
        </tbody>
      </table>
    )
    return <Card id={id} direction={direction} lines={[head, { line: 'figures', shows: figures }]} />
  }
  return (
    <Card
      id={id}
      direction={direction}
      lines={[
        head,
        {
          line: 'level',
          shows: (
            <p className="dn-summary__line dn-summary__line--apart">
              <span>
                {levelLabel} {face.level}
              </span>
              <span>{face.species}</span>
            </p>
          ),
        },
        {
          line: 'types',
          shows: (
            <p className="dn-summary__types">
              {face.types.map(({ type, text }) => (
                <TypeLabel key={type} type={type} text={text} />
              ))}
            </p>
          ),
        },
        {
          line: 'campaign',
          shows: (
            <p className="dn-summary__line">
              <span className="dn-summary__campaign">
                <ScrollingText text={face.campaign} still={still} />
              </span>
            </p>
          ),
        },
      ]}
    />
  )
}

/** The card's box, and its lines going and coming. */
function Card({ id, direction, lines }: { id: string; direction: 1 | -1; lines: readonly { line: string; shows: ReactNode }[] }) {
  return (
    <div className="dn-panel dn-panel--light dn-summary" aria-live="polite">
      <MotionConfig reducedMotion="user">
        <AnimatePresence initial={false} custom={direction}>
          <motion.div key={id} className="dn-summary__lines" variants={LINES} initial="away" animate="here" exit="gone" custom={direction}>
            {lines.map(({ line, shows }) => (
              <motion.div key={line} variants={LINE} custom={direction}>
                {shows}
              </motion.div>
            ))}
          </motion.div>
        </AnimatePresence>
      </MotionConfig>
    </div>
  )
}
