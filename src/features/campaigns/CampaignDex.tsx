import { useId, useState } from 'react'
import { CAMPAIGN_SHEET_ICONS, itemSheetIcon } from '../../data/sprites'
import type { DataPack } from '../../data/types'
import { useMessages } from '../../i18n'
import { encodeCreationCode, invitationOf, qrForm } from '../../shared/codec/codes'
import type { CampaignDocument } from '../../shared/schema/campaign'
import { DualScreen, ItemIconImage, QrCode, Screen, ScrollingBlock } from '../../ui'
import { DexKey, DexPage, StepBar, Tray } from '../../ui/dex'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import { EncounterWheel, FRESH_ENCOUNTER } from '../encounters/EncounterWheel'
import { useTitleAnimation } from '../options/title-animation'
import { CAMPAIGN_TOP, CampaignScene } from './CampaignScene'
import { RemoveCampaignPopup } from './RemoveCampaignPopup'
import './campaigns.css'

/** The tabs of a campaign's sheet, in their order along the bar: what is done with it first, which it opens on. */
export const CAMPAIGN_TABS = ['play', 'encounters', 'code'] as const
export type CampaignTab = (typeof CAMPAIGN_TABS)[number]

export interface CampaignDexProps {
  pack: DataPack
  campaign: CampaignDocument
  /** The app's address, for the creation link. */
  origin: string
  /** The join code of the session of this campaign being hosted from this device, when there is one. */
  hosting?: string | undefined
  /** The tab it opens on: the first unless said. */
  opening?: CampaignTab
  /** Leaves the sheet, to the campaigns. */
  onBack: () => void
  /** Opens the screen that hosts a session of the campaign. */
  onHost: () => void
  /** Puts a text on the clipboard; false when the browser refuses. */
  onCopy: (text: string) => Promise<boolean>
  onSaveFile: () => void
  /** Opens the campaign's making again, with everything as it is set. */
  onEdit: () => void
  /** Removes the campaign from this device: called once the question, asked over the sheet, is answered YES. */
  onRemove: () => void
  /** Opens one of its encounters, or a new one. */
  onEncounter: (id: string | undefined) => void
}

/**
 * A campaign's sheet, in a Pokédex (decisions 575 and 581). The top screen is
 * the place its pages show, with its cutscene and its title; below, its tabs.
 * The first is what is done with it: HOST A SESSION, the largest, then COPY
 * THE LINK, SAVE ITS FILE, EDIT and REMOVE, what each does behind the (i);
 * REMOVE asks first, in a popup (decision 601).
 * The second is its encounters on a wheel, the one in the middle told beside
 * it, with the green way to a new one last. The third is the creation link:
 * its QR code on this screen, the version of the rules it carries, and the
 * link to copy by hand. A tab is no step: the arrow at the bar's start leaves
 * the sheet. It changes nothing by itself.
 */
export function CampaignDex({ pack, campaign, origin, hosting, opening = 'play', onBack, onHost, onCopy, onSaveFile, onEdit, onRemove, onEncounter }: CampaignDexProps) {
  const messages = useMessages()
  const text = messages.campaigns
  const words = text.sheet
  const fights = messages.encounters
  const host = messages.session.host
  const dex = messages.creation.dex
  const still = usePrefersReducedMotion()
  const titleOff = useTitleAnimation() === 'off'
  const own = useId()
  const [tab, setTab] = useState<CampaignTab>(opening)
  const [about, setAbout] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [copied, setCopied] = useState<boolean>()
  const [looked, setLooked] = useState<string>()

  const rules = campaign.rulesHistory.at(-1)
  // The link players make their characters from; none for a campaign with no rules, which no screen of the app makes.
  const invitation = invitationOf(campaign, campaign.dataPackVersion)
  const code = invitation && encodeCreationCode(invitation, pack.species)
  const link = code === undefined ? undefined : `${origin}/#${code}`
  const names: Record<CampaignTab, string> = { play: words.play, encounters: fights.title, code: text.link }
  const tabId = (id: CampaignTab): string => `${own}-tab-${id}`
  const panel = `${own}-panel`

  // The encounter in the middle of the wheel; nothing on the green row that makes a new one.
  const at = looked === FRESH_ENCOUNTER ? undefined : (campaign.encounters.find((encounter) => encounter.id === looked) ?? campaign.encounters[0])

  const steps = (
    <StepBar
      label={words.tabsLabel}
      steps={CAMPAIGN_TABS.map((id) => ({ id, name: names[id], icon: <ItemIconImage icon={itemSheetIcon(CAMPAIGN_SHEET_ICONS[id])} scale={0.75} />, done: false, open: true }))}
      current={tab}
      onStep={setTab}
      back={{ label: dex.leave, onBack }}
      tabs={{ ids: tabId, panel }}
    />
  )
  const said =
    tab === 'play' ? (copied === undefined ? (rules ? text.entry(rules.version, rules.species.length) : '') : copied ? text.copied : text.notCopied) : tab === 'encounters' ? fights.entryHint(campaign.encounters.length) : rules ? text.version(rules.version) : ''
  const foot = (
    <>
      {tab === 'play' && (
        <DexKey shape="square" aria-label={dex.about} onClick={() => setAbout(true)}>
          {dex.aboutKey}
        </DexKey>
      )}
      <p className={`dn-dex-foot__said${tab === 'play' && copied === false ? ' dn-dex-foot__said--problem' : ''}`} role="status">
        {said}
      </p>
      {tab === 'encounters' && (
        <DexKey shape="go" onClick={() => onEncounter(at?.id)}>
          {at ? words.open : fights.new}
        </DexKey>
      )}
    </>
  )

  return (
    // The tabs' order gives the way their screens move: to the right goes on, to the left comes back.
    <DualScreen depth={CAMPAIGN_TABS.indexOf(tab)}>
      <Screen key={CAMPAIGN_TOP} kind="scene" label={campaign.name}>
        <CampaignScene id={campaign.id} name={campaign.name} look={campaign.look} still={still || titleOff} />
      </Screen>
      <Screen key={`${own} ${tab}`} kind="dex" label={names[tab]}>
        {/* Read out as the screen comes: whose sheet it is, and which tab. */}
        <DexPage title={`${campaign.name} · ${names[tab]}`} steps={steps} foot={foot} covered={about || removing} panel={{ id: panel, tab: tabId(tab) }}>
          {tab === 'play' && (
            <div className="dn-campaign-play">
              <DexKey shape="go" large onClick={onHost}>
                {hosting ? host.resume(hosting) : host.start}
              </DexKey>
              <DexKey tone="blue" large disabled={link === undefined} onClick={() => link !== undefined && void onCopy(link).then(setCopied)}>
                {text.copy}
              </DexKey>
              <DexKey tone="blue" large onClick={onSaveFile}>
                {text.saveFile}
              </DexKey>
              <DexKey tone="blue" large onClick={onEdit}>
                {words.edit}
              </DexKey>
              {/* Red, the colour of what cannot be undone: it asks first. */}
              <DexKey tone="red" large onClick={() => setRemoving(true)}>
                {text.removal.remove}
              </DexKey>
            </div>
          )}
          {tab === 'encounters' && (
            <EncounterWheel pack={pack} encounters={campaign.encounters} looked={looked} onLook={setLooked} onPick={onEncounter} still={still} />
          )}
          {tab === 'code' && code !== undefined && link !== undefined && (
            <div className="dn-campaign-code">
              <div className="dn-campaign-code__told">
                <ScrollingBlock className="dn-campaign-code__hint" text={text.linkHint} still={still} />
                {/* The link itself, to select and copy by hand where COPY THE LINK cannot. */}
                <input className="dn-dex-field__input dn-campaign-code__link" type="text" readOnly value={link} aria-label={text.link} onFocus={(event) => event.currentTarget.select()} />
              </div>
              <QrCode text={qrForm(code, origin)} label={text.link} tooLong={text.tooLarge} />
            </div>
          )}
        </DexPage>
        <Tray open={about} title={names.play} closeLabel={dex.close} onClose={() => setAbout(false)}>
          {/* Longer than the tray in French on a narrow phone: it scrolls, under a finger or the arrow keys. */}
          <div className="dn-campaign-about" tabIndex={0}>
            <p className="dn-tray__text">
              {hosting ? host.resume(hosting) : host.start}: {hosting ? host.running : host.startHint}
            </p>
            <p className="dn-tray__text">
              {text.copy}: {text.linkHint}
            </p>
            <p className="dn-tray__text">
              {text.saveFile}: {text.fileHint}
            </p>
            <p className="dn-tray__text">
              {words.edit}: {words.editHint}
            </p>
            <p className="dn-tray__text">
              {text.removal.remove}: {text.removeHint} {text.removal.characters}
            </p>
          </div>
        </Tray>
        <RemoveCampaignPopup open={removing} name={campaign.name} onRemove={onRemove} onKeep={() => setRemoving(false)} />
      </Screen>
    </DualScreen>
  )
}
