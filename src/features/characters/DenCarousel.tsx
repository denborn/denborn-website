import { type ReactNode, useState } from 'react'
import { DenInside, PickStrip, type PickStripItem, Showcase } from '../../ui'
import { directionOf, stepTo } from '../../ui/showcase'
import { CharacterCard } from './CharacterCard'
import type { Told } from './told'

/** One of those the carousel goes round: what is shown of it, and its place in the strip. */
export interface CarouselEntry {
  /** What tells it from the others. */
  id: string
  told: Told
  strip: PickStripItem
}

export interface DenCarouselProps {
  /** The screen's title: read out, and given the focus when the screen comes. */
  title: string
  entries: readonly CarouselEntry[]
  /** The one shown; the first when it is not among them. */
  shown?: string | undefined
  /** Another one is shown. */
  onShow: (id: string) => void
  /** What the small sheet says when there is no one to show. */
  empty: string
  /** The word before a level: Lv. or N. */
  levelLabel: string
  labels: { previous: string; next: string; strip: string }
  /** Nothing moves by itself (reduced motion, or the Options' switch). */
  still: boolean
  /** Something to say over everything, when there is something wrong to say. */
  notice?: ReactNode
  /** What stands under the small sheet for the one shown: the way to its sheet. */
  under?: ((id: string) => ReactNode) | undefined
  /** The foot's buttons. */
  foot: ReactNode
}

/**
 * Characters inside the den, one shown at a time (decisions 241 to 244): on
 * the left what is told of the one shown, on a small sheet, and under it what
 * its screen offers for it; on the right the one shown, large and alive on
 * its ground, between two arrows; across the screen under both, a strip of
 * their icons to pick one directly; then the foot. The den's backdrop brings
 * its own spot under the one shown (decision 257). The list of characters and
 * the choice of who comes into a session (decision 359) are both this.
 */
export function DenCarousel({ title, entries, shown, onShow, empty, levelLabel, labels, still, notice, under, foot }: DenCarouselProps) {
  const found = entries.findIndex((entry) => entry.id === shown)
  const index = found < 0 ? 0 : found
  const current = entries[index]
  // The side the one shown came in from: the right when going on, the left when going back.
  const [direction, setDirection] = useState<1 | -1>(1)
  // Where the one shown stands: the den's backdrop puts its own spot under it (decision 257).
  const [ground, setGround] = useState<HTMLElement | null>(null)
  const show = (to: number): void => {
    const next = entries[to]
    if (!next || to === index) return
    setDirection(directionOf(index, to))
    onShow(next.id)
  }
  const step = (by: 1 | -1): void => {
    const next = entries[stepTo(index, by, entries.length)]
    if (!next || next.id === current?.id) return
    setDirection(by)
    onShow(next.id)
  }

  return (
    <>
      <DenInside under={current ? ground : null} />
      <div className="dn-carousel">
        <h2 className="dn-visually-hidden" tabIndex={-1} data-page-heading>
          {title}
        </h2>
        {notice}
        <div className="dn-carousel__sides">
          <div className="dn-carousel__side">
            <CharacterCard id={current?.id ?? ''} face={current?.told.face ?? { kind: 'said', text: empty }} direction={direction} levelLabel={levelLabel} still={still} />
            {current && under?.(current.id)}
          </div>
          {current && (
            <Showcase
              shown={current.told.member}
              direction={direction}
              still={still}
              labels={entries.length > 1 ? { previous: labels.previous, next: labels.next } : undefined}
              onPrevious={() => step(-1)}
              onNext={() => step(1)}
              onGround={setGround}
            />
          )}
        </div>
        {current && <PickStrip label={labels.strip} items={entries.map((entry) => entry.strip)} chosen={current.id} onPick={(id) => show(entries.findIndex((entry) => entry.id === id))} still={still} />}
        <div className="dn-foot dn-foot--even">{foot}</div>
      </div>
    </>
  )
}
