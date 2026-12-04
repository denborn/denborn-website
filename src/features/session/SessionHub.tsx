import { AnimatePresence } from 'motion/react'
import type { ReactNode } from 'react'
import type { ItemIcon } from '../../data/types'
import { ItemIconImage, PickStrip, TopStrip, type TopStripProps } from '../../ui'
import { type CarouselOption, type DexKeyProps, EventKey, OptionCarousel } from '../../ui/dex'
import './session.css'

/** How large an option's picture is drawn on the carousel's slab, and in the strip under it, in DS pixels to a pixel of its own. */
const LARGE = 2
const SMALL = 0.75

/** One of the things a player can open from the hub. */
export interface HubOption {
  id: string
  /** Its word. */
  name: string
  /** What it would open now, when there is something to say: the points that wait, what it would evolve into. */
  hint?: string | undefined
  icon: ItemIcon
  /** Drawn in place of its icon, large on the carousel and small in the strip: the silhouette of another form (decision 436). */
  picture?: { large: ReactNode; small: ReactNode } | undefined
  /** Set apart from the others in the strip: the way out is red (decision 372). */
  tone?: 'red' | undefined
}

/** Something the game master set off, for the player to open (decision 361). */
export interface HubEvent {
  id: string
  /** Its word. */
  name: string
  icon: ItemIcon
  /** Drawn in place of its icon: the silhouette of another form (decision 436). */
  picture?: ReactNode | undefined
  /** The colour its key is lit in. */
  tone: NonNullable<DexKeyProps['tone']>
}

export interface SessionHubProps {
  /** The screen's title, read out and given the focus when it comes: the session it is. */
  title: string
  /** The strip across its top: the time, the player's Pokédollars (decision 371), the ping, the battery, as a fight's touch screen has (decision 249). */
  strip: TopStripProps
  /** What the game master set off and the player has not opened yet, the first to open first. No more than two show at once. */
  events: readonly HubEvent[]
  /** What is said in the events' place when there is something to say and no event: the line is down, the game master is away. */
  said?: string | undefined
  options: readonly HubOption[]
  /** The option shown; the first when it is not among them. */
  shown: string | undefined
  /** The side the one shown came in from. */
  direction: 1 | -1
  /** Nothing moves by itself (reduced motion). */
  still: boolean
  labels: { options: string; previous: string; next: string; all: string; events: string }
  onShow: (id: string, direction: 1 | -1) => void
  onOpen: (id: string) => void
  onEvent: (id: string) => void
  /** What comes over the screen: a popup. What is under it can then be neither pressed nor read. */
  over?: ReactNode
  /** Something is over the screen. */
  covered?: boolean
}

/** How many events show at once: the next one comes when one of them is done with. */
const EVENTS_SHOWN = 2

/**
 * A session's hub (decision 360), inside the den (decision 377): across the
 * top, the strip of a fight's touch screen; under it, in the first quarter of the
 * screen, a wide opening where what the game master sets off drops in as
 * large keys (decision 361); then the options, one shown large at a time
 * between two arrows; and along the bottom a strip of their icons, to pick
 * one directly. It shows and asks; what an option opens is its page's.
 */
export function SessionHub({ title, strip, events, said, options, shown, direction, still, labels, onShow, onOpen, onEvent, over, covered = false }: SessionHubProps) {
  const found = options.findIndex((option) => option.id === shown)
  const index = found < 0 ? 0 : found
  const current = options[index]
  const step = (by: 1 | -1): void => {
    const next = options[(index + by + options.length) % options.length]
    if (next && next.id !== current?.id) onShow(next.id, by)
  }
  const carousel: CarouselOption[] = options.map((option) => ({
    id: option.id,
    name: option.name,
    hint: option.hint,
    picture: option.picture?.large ?? <ItemIconImage icon={option.icon} scale={LARGE} />,
  }))
  return (
    <>
      <div className="dn-hub" inert={covered}>
        <TopStrip {...strip} />
        <h2 className="dn-visually-hidden" tabIndex={-1} data-page-heading>
          {title}
        </h2>
        <div className="dn-hub__events" role="group" aria-label={labels.events}>
          <AnimatePresence initial={false}>
            {events.slice(0, EVENTS_SHOWN).map((event) => (
              <EventKey key={event.id} tone={event.tone} picture={event.picture ?? <ItemIconImage icon={event.icon} scale={0.75} />} onClick={() => onEvent(event.id)}>
                {event.name}
              </EventKey>
            ))}
          </AnimatePresence>
          {events.length === 0 && said !== undefined && (
            <p className="dn-hub__said dn-text-outline" role="status">
              {said}
            </p>
          )}
        </div>
        <OptionCarousel
          label={labels.options}
          options={carousel}
          shown={current?.id}
          direction={direction}
          still={still}
          labels={{ previous: labels.previous, next: labels.next }}
          onPrevious={() => step(-1)}
          onNext={() => step(1)}
          onOpen={onOpen}
        />
        <PickStrip
          label={labels.all}
          items={options.map((option) => ({ id: option.id, name: option.name, tone: option.tone, picture: option.picture?.small ?? <ItemIconImage icon={option.icon} scale={SMALL} /> }))}
          chosen={current?.id}
          onPick={(id) => {
            const to = options.findIndex((option) => option.id === id)
            if (to >= 0 && to !== index) onShow(id, to > index ? 1 : -1)
          }}
          still={still}
        />
      </div>
      {over}
    </>
  )
}
