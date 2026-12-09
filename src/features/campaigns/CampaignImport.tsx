import { useRef, useState } from 'react'
import type { DataPack } from '../../data/types'
import { useMessages } from '../../i18n'
import type { Messages } from '../../i18n/en'
import type { CampaignDocument } from '../../shared/schema/campaign'
import type { WriteResult } from '../../storage/library'
import { CampaignCutIn, DenInside, DualScreen, OptionButton, Screen } from '../../ui'
import { DexKey } from '../../ui/dex'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import { type CardFace, CharacterCard } from '../characters/CharacterCard'
import { DEN, DenScreen } from '../home/DenScreen'
import { useTitleAnimation } from '../options/title-animation'
import { CampaignIconPicture } from './CampaignIconPicture'
import type { CampaignProblem, IncomingCampaign, IncomingCampaignResult } from './incoming-campaign'
import './campaigns.css'

export interface CampaignImportProps {
  pack: DataPack
  /** Reads the text of a picked file. */
  read: (text: string) => IncomingCampaignResult
  /** The text of a picked file, or nothing when the file is larger than any of Denborn's. */
  textOfFile: (file: File) => Promise<string | undefined>
  /** Keeps the campaign on this device, in the place of the copy kept here when there is one. */
  onKeep: (campaign: CampaignDocument) => WriteResult
  /** Shows the campaign kept here under an id. */
  onOpen: (id: string) => void
  onBack: () => void
}

type Step = { at: 'ask'; problem?: CampaignProblem } | { at: 'found'; incoming: IncomingCampaign; serial: number; notKept?: Extract<WriteResult, { ok: false }>['reason'] }

/**
 * Taking in a campaign from its file (decisions 117 and 584), the way a
 * character is taken in, on the campaigns' own den: raging on the top screen,
 * where the campaign read comes with its cutscene and its title; inside the
 * den on the bottom screen, its file on creation's blue key, then the
 * campaign read, its icon beside what is told of it. New here: ADD IT. Here
 * already as it is: OPEN IT. Here already otherwise: both copies' figures
 * side by side, REPLACE or KEEP THE ONE HERE. Nothing is kept without a tap.
 */
export function CampaignImport({ pack, read, textOfFile, onKeep, onOpen, onBack }: CampaignImportProps) {
  const messages = useMessages()
  const text = messages.campaigns.importing
  const reduced = usePrefersReducedMotion()
  const switchedOff = useTitleAnimation() === 'off'
  const still = reduced || switchedOff
  const [step, setStep] = useState<Step>({ at: 'ask' })
  const picker = useRef<HTMLInputElement>(null)
  // Reading a file takes a moment: only the last file picked may speak.
  const reading = useRef(0)
  // Each campaign read is a new one on the den, even the same one read again.
  const serial = useRef(0)

  const open = async (file: File): Promise<void> => {
    const mine = ++reading.current
    const content = await textOfFile(file)
    if (mine !== reading.current) return
    const incoming: IncomingCampaignResult = content === undefined ? { ok: false, problem: 'tooLarge' } : read(content)
    setStep(incoming.ok ? { at: 'found', incoming, serial: ++serial.current } : { at: 'ask', problem: incoming.problem })
  }
  const keep = (found: Extract<Step, { at: 'found' }>): void => {
    const saved = onKeep(found.incoming.campaign)
    if (saved.ok) onOpen(found.incoming.campaign.id)
    else setStep({ ...found, notKept: saved.reason })
  }
  const found = step.at === 'found' ? step : undefined

  return (
    <DualScreen depth={found ? 1 : 0}>
      <DenScreen key={DEN} label={text.title} light="rage">
        <CampaignCutIn shown={found && { id: `${found.incoming.campaign.id} ${String(found.serial)}`, name: found.incoming.campaign.name, cutscenes: found.incoming.campaign.look.cutscenes }} still={still} />
      </DenScreen>
      {found ? (
        <Screen key="found" kind="den" label={text.title}>
          <Found pack={pack} found={found} still={still} messages={messages} onKeep={() => keep(found)} onOpen={onOpen} onBack={() => setStep({ at: 'ask' })} />
        </Screen>
      ) : (
        <Screen key="ways" kind="den" label={text.title}>
          <DenInside />
          <div className="dn-import">
            <h2 className="dn-visually-hidden" tabIndex={-1} data-page-heading>
              {text.title}
            </h2>
            {/* Creation's own blue key, as the import of a character has for its file (decision 354). A campaign has no code of its own (decision 117). */}
            <div className="dn-import__keys">
              <DexKey tone="blue" large aria-label={messages.import.chooseFile} onClick={() => picker.current?.click()}>
                {messages.import.fileKey}
              </DexKey>
            </div>
            {/* The browser's own file window does the choosing; the key above opens it. */}
            <input
              ref={picker}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => {
                const file = event.currentTarget.files?.[0]
                // Emptied, so that choosing the same file again is still a change.
                event.currentTarget.value = ''
                if (file) void open(file)
              }}
            />
            {step.at === 'ask' && step.problem ? (
              <p key="problem" className="dn-note dn-note--error" role="alert">
                {text.problem[step.problem]}
              </p>
            ) : (
              <p key="hint" className="dn-note">
                {text.fileHint}
              </p>
            )}
            <div className="dn-foot dn-foot--even">
              <OptionButton onClick={onBack} data-sound="back">
                {messages.nav.back}
              </OptionButton>
              <OptionButton primary disabled>
                {text.entry}
              </OptionButton>
            </div>
          </div>
        </Screen>
      )}
    </DualScreen>
  )
}

interface FoundProps {
  pack: DataPack
  found: Extract<Step, { at: 'found' }>
  still: boolean
  messages: Messages
  onKeep: () => void
  onOpen: (id: string) => void
  onBack: () => void
}

/**
 * A campaign read, inside the den: what is told of it on a small sheet, and its icon on the Pokédex's slab beside it; its name
 * is the sheet's, and its title on the top screen. New here, or here as it is: its figures. Here otherwise: both copies' figures
 * side by side, KEEP THE ONE HERE for the copy kept here, and REPLACE, put forward only when the copy coming in is more recent
 * or the one here cannot be read, as for a character (decision 335). Both keys are on the foot: under the sheet, as a
 * character's SHEET key is, one would leave a campaign's figures no room on a narrow phone once a warning is said.
 */
function Found({ pack, found, still, messages, onKeep, onOpen, onBack }: FoundProps) {
  const text = messages.campaigns
  const shared = messages.import
  const { campaign, kept, standing } = found.incoming
  const told: { label: string; of: (copy: CampaignDocument) => number | undefined }[] = [
    { label: text.importing.rulesVersion, of: (copy) => copy.rulesHistory.at(-1)?.version },
    { label: text.rules.species, of: (copy) => copy.rulesHistory.at(-1)?.species.length },
    { label: text.rules.startingLevel, of: (copy) => copy.rulesHistory.at(-1)?.startingLevel },
    { label: messages.encounters.title, of: (copy) => copy.encounters.length },
  ]
  const figure = (value: number | undefined): string => (value === undefined ? messages.sheet.noFigure : String(value))
  const apart = standing !== 'new' && standing !== 'same'
  const face: CardFace = apart
    ? {
        kind: 'compare',
        name: campaign.name,
        columns: [shared.columns.here, shared.columns.coming],
        figures: told.map(({ label, of }) => ({ label, here: kept ? figure(of(kept)) : messages.sheet.noFigure, coming: figure(of(campaign)) })),
      }
    : { kind: 'figures', name: campaign.name, figures: told.map(({ label, of }) => ({ label, value: figure(of(campaign)) })) }
  const said = standing === 'new' ? text.importing.ready(campaign.name) : standing === 'same' ? shared.same(campaign.name) : shared.verdict[standing]
  const open = (): void => onOpen(campaign.id)

  return (
    <>
      <DenInside />
      <div className="dn-carousel dn-import__found">
        <h2 className="dn-visually-hidden" tabIndex={-1} data-page-heading>
          {text.importing.title}
        </h2>
        <div className="dn-carousel__sides dn-campaign-read">
          <div className="dn-carousel__side dn-import__side--alone">
            <CharacterCard id={`${campaign.id} ${String(found.serial)}`} face={face} direction={1} levelLabel={messages.characters.level} still={still} />
          </div>
          <span className="dn-dex-slab dn-campaign-read__icon" aria-hidden="true">
            <CampaignIconPicture pack={pack} icon={campaign.look.icon} scale={2} />
          </span>
        </div>
        <p className={`dn-note${found.notKept ? ' dn-note--error' : ''}`} role={found.notKept ? 'alert' : undefined}>
          {/* One piece of the line, so that what is said and its warning read on as one sentence after the other. */}
          <span>
            {found.notKept ? messages.saving[found.notKept] : said}
            {found.incoming.otherGameData && <span className="dn-note--error"> {text.importing.otherData}</span>}
          </span>
        </p>
        <div className="dn-foot dn-foot--even">
          <OptionButton onClick={onBack} data-sound="back">
            {messages.nav.back}
          </OptionButton>
          {standing === 'new' ? (
            <OptionButton primary onClick={onKeep}>
              {shared.add}
            </OptionButton>
          ) : standing === 'same' ? (
            <OptionButton primary onClick={open}>
              {text.importing.open}
            </OptionButton>
          ) : (
            <>
              <OptionButton secondary onClick={open}>
                {shared.keep}
              </OptionButton>
              <OptionButton primary={standing === 'newer' || standing === 'unreadable'} onClick={onKeep}>
                {shared.replace}
              </OptionButton>
            </>
          )}
        </div>
      </div>
    </>
  )
}
