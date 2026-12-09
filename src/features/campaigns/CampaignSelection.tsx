import { useState } from 'react'
import type { DataPack } from '../../data/types'
import { useMessages } from '../../i18n'
import type { CampaignDocument } from '../../shared/schema/campaign'
import type { Stored } from '../../storage/library'
import { CampaignCutIn, DenInside, DualScreen, OptionButton, PickStrip, PokemonIcon, Screen } from '../../ui'
import { OptionCarousel } from '../../ui/dex'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import { DEN, DenScreen } from '../home/DenScreen'
import { useTitleAnimation } from '../options/title-animation'
import { CampaignIconPicture } from './CampaignIconPicture'
import './campaigns.css'

/** The entry that is no campaign: the way to a new one, last on the carousel. No campaign has an empty id. */
export const FRESH = ''

export interface CampaignSelectionProps {
  pack: DataPack
  entries: readonly Stored<CampaignDocument>[]
  /** The one shown, by the id it is kept under, or `FRESH`; the first when it is not among them. */
  shown?: string | undefined
  onShow: (id: string) => void
  onBack: () => void
  onNew: () => void
  /** Opens the screen that takes in a campaign from its file. */
  onImport: () => void
  /** Opens one of them, by the id it is kept under. */
  onOpen: (id: string) => void
  /** Hosts a session of one of them. */
  onHost: (id: string) => void
}

/** How large a campaign's icon is on the carousel's slab and in the strip, in DS pixels to a pixel of its own. */
const LARGE = 2
const SMALL = 0.75

/**
 * The campaigns this device keeps as their game master (decision 572): the
 * den of every page on the top screen, raging, with the cutscene and the name
 * of the one shown (decision 573); inside the den on the bottom screen, a
 * carousel of them, one shown large at a time with its icon and its name, a
 * strip of their icons to pick one directly, and last a green way to a new
 * one. A press on the one shown opens it; HOST hosts a session of it, the
 * first of the keys after BACK and in red, before NEW and IMPORT (decision
 * 598).
 */
export function CampaignSelection({ pack, entries, shown, onShow, onBack, onNew, onImport, onOpen, onHost }: CampaignSelectionProps) {
  const messages = useMessages()
  const text = messages.campaigns
  const words = text.selection
  const reduced = usePrefersReducedMotion()
  const switchedOff = useTitleAnimation() === 'off'
  const still = reduced || switchedOff
  // The side the one shown came in from: the right when going on, the left when going back.
  const [direction, setDirection] = useState<1 | -1>(1)

  const options = [
    ...entries.map((entry) => {
      const campaign = entry.read.ok ? entry.read.value : undefined
      const rules = campaign?.rulesHistory.at(-1)
      // One that cannot be read is listed, never dropped: its page gives its file and the way to remove it.
      if (!campaign || !rules) return { id: entry.id, name: text.unreadable, hint: undefined, campaign: undefined, large: <PokemonIcon num={0} scale={LARGE} />, small: <PokemonIcon num={0} scale={SMALL} /> }
      return {
        id: entry.id,
        name: campaign.name,
        hint: text.entry(rules.version, rules.species.length),
        campaign,
        large: <CampaignIconPicture pack={pack} icon={campaign.look.icon} scale={LARGE} />,
        small: <CampaignIconPicture pack={pack} icon={campaign.look.icon} scale={SMALL} />,
      }
    }),
    { id: FRESH, name: words.freshName, hint: undefined, campaign: undefined, large: <Plus large />, small: <Plus /> },
  ]
  const found = options.findIndex((option) => option.id === shown)
  const index = found < 0 ? 0 : found
  const current = options[index]
  const show = (to: number, by: 1 | -1): void => {
    const next = options[(to + options.length) % options.length]
    if (!next || next.id === current?.id) return
    setDirection(by)
    onShow(next.id)
  }
  const open = (id: string): void => (id === FRESH ? onNew() : onOpen(id))
  const hosted = current?.campaign

  return (
    <DualScreen>
      <DenScreen key={DEN} label={text.title} light="rage">
        <CampaignCutIn shown={hosted && { id: hosted.id, name: hosted.name, cutscenes: hosted.look.cutscenes }} still={still} />
      </DenScreen>
      <Screen kind="den" label={text.title}>
        <DenInside />
        <div className="dn-campaigns">
          <h2 className="dn-visually-hidden" tabIndex={-1} data-page-heading>
            {text.title}
          </h2>
          <OptionCarousel
            label={words.carousel}
            options={options.map((option) => ({ id: option.id, name: option.name, hint: option.hint, picture: option.large }))}
            shown={current?.id}
            direction={direction}
            still={still}
            labels={{ previous: words.previous, next: words.next }}
            onPrevious={() => show(index - 1, -1)}
            onNext={() => show(index + 1, 1)}
            onOpen={open}
          />
          <PickStrip
            label={words.strip}
            items={options.map((option) => ({ id: option.id, name: option.name, picture: option.small }))}
            chosen={current?.id}
            onPick={(id) => {
              const to = options.findIndex((option) => option.id === id)
              if (to >= 0 && to !== index) show(to, to > index ? 1 : -1)
            }}
            still={still}
          />
          <div className="dn-foot dn-foot--even">
            <OptionButton onClick={onBack} data-sound="back">
              {messages.nav.back}
            </OptionButton>
            {/* What the campaigns are for, first after the way back and in red (decision 598). */}
            <OptionButton play aria-label={words.hostLabel} disabled={!hosted} onClick={() => hosted && onHost(hosted.id)}>
              {words.host}
            </OptionButton>
            <OptionButton primary onClick={onNew}>
              {text.new}
            </OptionButton>
            <OptionButton secondary onClick={onImport}>
              {text.importing.entry}
            </OptionButton>
          </div>
        </div>
      </Screen>
    </DualScreen>
  )
}

/** The plus of the way to a new campaign: the green of creation's "+ New" row (decision 299). */
function Plus({ large = false }: { large?: boolean }) {
  return (
    <span className={`dn-campaigns__plus${large ? ' dn-campaigns__plus--large' : ''}`} aria-hidden="true" />
  )
}
