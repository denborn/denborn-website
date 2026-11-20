import { useId, useState } from 'react'
import { SHEET_ICONS, itemSheetIcon } from '../../data/sprites'
import type { DataPack } from '../../data/types'
import type { SheetNumbers } from '../../domain/sheet'
import { useLanguage, useMessages } from '../../i18n'
import type { CharacterDocument } from '../../shared/schema/character'
import { DualScreen, ItemIconImage, QrCode, Screen } from '../../ui'
import { DexKey, DexPage, StepBar } from '../../ui/dex'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import { DEX } from '../creation/Creation'
import { RecapScreen } from '../creation/RecapScreen'
import { recapOfCharacter } from '../creation/recap'
import { BagTab } from './BagTab'
import { MovesTab } from './MovesTab'
import { ProfileTab } from './ProfileTab'
import { ShareTab } from './ShareTab'
import { SpeciesTab } from './SpeciesTab'
import { type SheetView, characterLink } from './shown'
import './sheet.css'

/** The sheet's tabs, in their order along the bar. */
export const SHEET_TABS = ['bag', 'profile', 'moves', 'species', 'share'] as const
export type SheetTab = (typeof SHEET_TABS)[number]

export interface CharacterSheetProps {
  pack: DataPack
  character: CharacterDocument
  /** Its stats and the other numbers worked out from it. */
  numbers: SheetNumbers
  /** The app's address, for the link its QR code holds. */
  origin: string
  /** Something to say along the bottom in place of the tab's name, such as a warning about other game data. */
  notice?: string | undefined
  /** Leaves the sheet, to the screen it was opened from. */
  onBack: () => void
  onSaveFile: () => void
  onPrint: () => void
  /** Asks to remove it from this device: the answer is confirmed on a screen of its own. */
  onRemove: () => void
  /** Opens the screen where the points its levels brought are placed. */
  onPlacePoints: () => void
  /** The tab it opens on: the Bag unless said. */
  opening?: SheetTab
}

/**
 * A character's sheet, in the Pokédex of its creation: the same top screen,
 * filled, with the Pokémon coming up onto its plate as the sheet opens, and
 * its HP and condition on a band at the plate's foot; below, its tabs: the Bag, its profile, its moves,
 * its types and evolution, and the ways to take it elsewhere, whose QR code
 * then takes the top screen. A tab is no step: the arrow at the bar's start
 * leaves the sheet. It shows; it changes nothing.
 */
export function CharacterSheet(props: CharacterSheetProps) {
  const { pack, character, numbers, origin, notice, onBack, onSaveFile, onPrint, onRemove, onPlacePoints, opening = 'bag' } = props
  const language = useLanguage()
  const messages = useMessages()
  const text = messages.sheet
  const still = usePrefersReducedMotion()
  const [tab, setTab] = useState<SheetTab>(opening)
  const own = useId()
  const tabId = (id: SheetTab): string => `${own}-tab-${id}`
  const panel = `${own}-panel`
  const shown: SheetView = { pack, character, numbers, language, messages }

  const steps = (
    <StepBar
      label={text.tabsLabel}
      steps={SHEET_TABS.map((id) => ({ id, name: text.tabs[id], icon: <ItemIconImage icon={itemSheetIcon(SHEET_ICONS[id])} scale={0.75} />, done: false, open: true }))}
      current={tab}
      onStep={setTab}
      back={{ label: text.leave, onBack }}
      tabs={{ ids: tabId, panel }}
    />
  )
  // Along the bottom: the tab's name, or what has to be said over it; on SHARE, what the top screen's code is.
  const said = notice ?? (tab === 'share' ? text.qr : text.tabs[tab])
  // The profile says what points wait; PLACE opens their screen while some do, and the character is not dead.
  const pointsWait = numbers.unplaced.attributes + numbers.unplaced.tv > 0 && character.condition.state !== 'dead'
  const foot = (
    <>
      <p className={`dn-dex-foot__said${notice ? ' dn-dex-foot__said--problem' : ''}`} role={notice ? 'status' : undefined}>
        {said}
      </p>
      {tab === 'profile' && pointsWait && (
        <DexKey shape="go" onClick={onPlacePoints}>
          {messages.progress.points.place}
        </DexKey>
      )}
    </>
  )

  return (
    // The tabs' order gives the way their screens move: to the right goes on, to the left comes back.
    <DualScreen depth={SHEET_TABS.indexOf(tab)}>
      {tab === 'share' ? (
        <Screen key="code" kind="dex" label={character.nickname}>
          <div className="dn-lineup dn-lineup--code">
            <QrCode text={characterLink(character, origin)} label={character.nickname} tooLong={text.tooLarge} />
          </div>
        </Screen>
      ) : (
        <Screen key={DEX} kind="dex" label={character.nickname}>
          <RecapScreen pack={pack} recap={recapOfCharacter(character, numbers, pack)} language={language} messages={messages} arrive />
        </Screen>
      )}
      <Screen key={`${own} ${tab}`} kind="dex" label={text.tabs[tab]}>
        {/* Read out as the screen comes: whose sheet it is, and which tab. */}
        <DexPage title={`${character.nickname} · ${text.tabs[tab]}`} steps={steps} foot={foot} panel={{ id: panel, tab: tabId(tab) }}>
          {tab === 'bag' && <BagTab {...shown} still={still} />}
          {tab === 'profile' && <ProfileTab {...shown} still={still} />}
          {tab === 'moves' && <MovesTab {...shown} still={still} />}
          {tab === 'species' && <SpeciesTab {...shown} />}
          {tab === 'share' && <ShareTab text={text} onSaveFile={onSaveFile} onPrint={onPrint} onRemove={onRemove} />}
        </DexPage>
      </Screen>
    </DualScreen>
  )
}
