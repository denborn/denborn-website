import { type ReactNode, type SyntheticEvent, useRef, useState } from 'react'
import type { DataPack } from '../../data/types'
import { useLanguage, useMessages } from '../../i18n'
import type { Messages } from '../../i18n/en'
import type { CharacterDocument } from '../../shared/schema/character'
import type { WriteResult } from '../../storage/library'
import { DenInside, DualScreen, OptionButton, Screen, Showcase, TextField } from '../../ui'
import { DexKey } from '../../ui/dex'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import type { Transfer } from '../../ui/transfer'
import type { CastMember } from '../../ui/wanderers'
import { type CardFace, CharacterCard } from '../characters/CharacterCard'
import { type Told, tellCharacter } from '../characters/told'
import { DEN, DenScreen } from '../home/DenScreen'
import { useTitleAnimation } from '../options/title-animation'
import type { CameraProblem, CameraProps } from '../scan/camera'
import type { Incoming, IncomingCharacter, IncomingProblem } from './incoming'

export interface ImportCharacterProps {
  pack: DataPack
  /** A code given on arrival, when a character's link was opened from outside the app. */
  arrivedWith?: string | undefined
  /** The characters kept on this device: on the den's plain, as on the list (decision 334). */
  cast: readonly CastMember[]
  /** Reads the text of a picked file. */
  readFile: (text: string) => Incoming
  /** Reads a pasted or scanned text. */
  readCode: (text: string) => Incoming
  /** The text of a picked file, or nothing when the file is larger than any of Denborn's. */
  textOfFile: (file: File) => Promise<string | undefined>
  /** Draws the camera's picture and reads the QR codes in it. Left out where there is no way to scan. */
  camera?: ((props: CameraProps) => ReactNode) | undefined
  /** Keeps the character on this device, in the place of the copy kept here when there is one. */
  onKeep: (incoming: IncomingCharacter) => WriteResult
  /** The character kept has sunk into the den: back to the list, where it is the one shown (decision 334). */
  onKept: (id: string) => void
  /** Shows the sheet of the character kept here under an id. */
  onOpen: (id: string) => void
  onBack: () => void
}

type Way = 'file' | 'link' | 'qr'
type WayProblem = { way: 'file' | 'link'; reason: IncomingProblem } | { way: 'qr'; reason: IncomingProblem | CameraProblem }

/** What the bottom screen shows while nothing has been read: the ways in, or the camera. */
type View = 'ways' | 'scan'

type Step =
  /** Choosing a way in; what went wrong with the last one tried, if anything. */
  | { at: 'ask'; problem?: WayProblem }
  | { at: 'scan' }
  /** A character was read and comes down the den's light; the bottom screen holds the view it was read from. */
  | { at: 'coming'; incoming: IncomingCharacter; serial: number; from: View }
  /** It is on the den, shown on the bottom screen; `notKept` when the device then refused to keep it. */
  | { at: 'found'; incoming: IncomingCharacter; serial: number; notKept?: Extract<WriteResult, { ok: false }>['reason'] }
  /** It was kept, and sinks into the den. */
  | { at: 'going'; incoming: IncomingCharacter; serial: number }

const afterReading = (incoming: Incoming, way: Way, from: View, serial: number): Step =>
  incoming.ok ? { at: 'coming', incoming, serial, from } : { at: 'ask', problem: { way, reason: incoming.problem } }

const isCameraProblem = (reason: IncomingProblem | CameraProblem): reason is CameraProblem => reason === 'denied' || reason === 'none' || reason === 'unsupported'

/**
 * Taking in a character (decision 334): the other side of the list of
 * characters. The top screen is the list's den, its light turned blue, the
 * characters on its plain. The bottom screen is the den's inside, with the
 * ways in: its file and its QR code on creation's keys, its link or code
 * under them; the camera, when it is used, comes onto the bottom screen
 * (decision 336). A character read comes down the blue light inside the Poké
 * Transfer's rings (decision 338), then is shown as the list shows one: its
 * small sheet, itself on its ground. IMPORT keeps it, and it sinks into the
 * den; already here as it is, SHEET opens it; already here otherwise, both
 * copies' figures are side by side, REPLACE takes the place of IMPORT and
 * SHEET opens the copy kept here (decisions 107 and 335). Nothing is kept
 * without a tap.
 */
export function ImportCharacter({ pack, arrivedWith, cast, readFile, readCode, textOfFile, camera, onKeep, onKept, onOpen, onBack }: ImportCharacterProps) {
  const language = useLanguage()
  const messages = useMessages()
  const text = messages.import
  // As on the list: nothing moves by itself with reduced motion, nor with the Options' switch off (decision 206).
  const reduced = usePrefersReducedMotion()
  const switchedOff = useTitleAnimation() === 'off'
  const still = reduced || switchedOff
  const [step, setStep] = useState<Step>(() => (arrivedWith === undefined ? { at: 'ask' } : afterReading(readCode(arrivedWith), 'link', 'ways', 0)))
  const [link, setLink] = useState('')
  // Each character read is a new one in the den's light, even the same one read again.
  const serial = useRef(0)
  const read = (incoming: Incoming, way: Way, from: View): void => {
    if (incoming.ok) setLink('')
    setStep(afterReading(incoming, way, from, ++serial.current))
  }
  // Reading a file takes a moment: only the last file picked may speak.
  const reading = useRef(0)
  // Who was on the plain when it was kept: the one kept walks in on the list, not while it sinks into the den.
  const [heldCast, setHeldCast] = useState<readonly CastMember[]>()

  const keep = (incoming: IncomingCharacter, at: number): void => {
    setHeldCast(cast)
    const saved = onKeep(incoming)
    if (saved.ok) setStep({ at: 'going', incoming, serial: at })
    else {
      setHeldCast(undefined)
      setStep({ at: 'found', incoming, serial: at, notKept: saved.reason })
    }
  }

  const carried = step.at === 'coming' || step.at === 'found' || step.at === 'going' ? step : undefined
  const told = carried && tellCharacter(carried.incoming.character.id, carried.incoming.character, pack, language, messages)
  const transfer: Transfer | undefined = carried && told && { serial: carried.serial, member: told.member, kept: carried.at === 'going' }

  const view: View | 'found' = step.at === 'found' || step.at === 'going' ? 'found' : step.at === 'coming' ? step.from : step.at === 'scan' ? 'scan' : 'ways'
  const coming = step.at === 'coming' ? text.coming(step.incoming.character.nickname) : undefined
  // Back one step: from what was read, or from the camera, to the ways in; from the ways in, out to the list.
  const back = step.at === 'ask' ? onBack : () => setStep({ at: 'ask' })

  return (
    <DualScreen depth={view === 'ways' ? 0 : 1}>
      <DenScreen
        key={DEN}
        label={text.title}
        cast={heldCast ?? cast}
        light="transfer"
        transfer={transfer}
        onLanded={() => setStep((now) => (now.at === 'coming' ? { at: 'found', incoming: now.incoming, serial: now.serial } : now))}
        onSwallowed={step.at === 'going' ? () => onKept(step.incoming.character.id) : undefined}
      />
      {view === 'found' && carried && told ? (
        <Screen key="found" kind="den" label={text.title}>
          <Found
            incoming={carried.incoming}
            serial={carried.serial}
            told={told}
            notKept={step.at === 'found' ? step.notKept : undefined}
            held={step.at === 'going'}
            still={still}
            messages={messages}
            onKeep={() => keep(carried.incoming, carried.serial)}
            onOpen={onOpen}
            onBack={back}
          />
        </Screen>
      ) : view === 'scan' ? (
        <Screen key="scan" kind="den" label={text.title}>
          <DenInside />
          <div className="dn-import dn-import--scan">
            <h2 className="dn-visually-hidden" tabIndex={-1} data-page-heading>
              {text.title}
            </h2>
            <div className="dn-import__camera">
              {camera && (
                <div className="dn-camera">
                  {camera({
                    // Once a code was read the camera may go on seeing it: only the first reading counts.
                    onText: (scanned) => setStep((now) => (now.at === 'scan' ? afterReading(readCode(scanned), 'qr', 'scan', ++serial.current) : now)),
                    onProblem: (reason) => setStep((now) => (now.at === 'scan' ? { at: 'ask', problem: { way: 'qr', reason } } : now)),
                  })}
                  <span className="dn-camera__frame dn-camera__frame--import" />
                </div>
              )}
            </div>
            <p className="dn-note" role="status">
              {coming ?? text.aim}
            </p>
            {!coming && <p className="dn-visually-hidden">{text.looking}</p>}
            <div className="dn-foot dn-foot--even">
              <OptionButton onClick={back}>{text.stop}</OptionButton>
              <OptionButton primary disabled>
                {text.entry}
              </OptionButton>
            </div>
          </div>
        </Screen>
      ) : (
        <Screen key="ways" kind="den" label={text.title}>
          <WaysIn
            text={text}
            back={messages.nav.back}
            problem={step.at === 'ask' ? step.problem : undefined}
            coming={coming}
            canScan={camera !== undefined}
            link={link}
            onLinkChange={setLink}
            onFile={async (file) => {
              const mine = ++reading.current
              const content = await textOfFile(file)
              if (mine !== reading.current) return
              if (content === undefined) setStep({ at: 'ask', problem: { way: 'file', reason: 'tooLarge' } })
              else read(readFile(content), 'file', 'ways')
            }}
            onLink={() => read(readCode(link), 'link', 'ways')}
            onScan={() => setStep({ at: 'scan' })}
            onBack={back}
          />
        </Screen>
      )}
    </DualScreen>
  )
}

interface WaysInProps {
  text: Messages['import']
  back: string
  problem: WayProblem | undefined
  /** What is said while a character read comes down the den's light: the ways in are held meanwhile. */
  coming: string | undefined
  canScan: boolean
  link: string
  onLinkChange: (link: string) => void
  onFile: (file: File) => Promise<void>
  onLink: () => void
  onScan: () => void
  onBack: () => void
}

/**
 * The ways in, over the den's inside: its file and its QR code side by side on
 * creation's keys (decision 354),
 * its link or code under them, then what went wrong with the last way tried,
 * and the foot, with IMPORT shut until a character is read.
 */
function WaysIn({ text, back, problem, coming, canScan, link, onLinkChange, onFile, onLink, onScan, onBack }: WaysInProps) {
  const picker = useRef<HTMLInputElement>(null)
  const held = coming !== undefined
  // What went wrong is said on the line under the field, across the whole screen, whichever way was tried, in the place of the field's
  // hint: on the smallest phone the two would not fit. The field is marked when it was the link.
  const said = problem && (isCameraProblem(problem.reason) ? text.camera[problem.reason] : text.problem[problem.reason])
  const open = (event: SyntheticEvent): void => {
    event.preventDefault()
    if (!held && link.trim() !== '') onLink()
  }

  return (
    <>
      <DenInside />
      <div className="dn-import">
        <h2 className="dn-visually-hidden" tabIndex={-1} data-page-heading>
          {text.title}
        </h2>
        {/* Creation's own keys (decision 289): its file blue as LINK is, its QR code grey as QR is (decision 354). */}
        <div className="dn-import__keys">
          <DexKey tone="blue" large aria-label={text.chooseFile} disabled={held} onClick={() => picker.current?.click()}>
            {text.fileKey}
          </DexKey>
          {canScan && (
            <DexKey tone="grey" large aria-label={text.scan} disabled={held} onClick={onScan}>
              {text.qrKey}
            </DexKey>
          )}
        </div>
        {/* The browser's own file window does the choosing; the button above opens it. */}
        <input
          ref={picker}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(event) => {
            const file = event.currentTarget.files?.[0]
            // Emptied, so that choosing the same file again is still a change.
            event.currentTarget.value = ''
            if (file) void onFile(file)
          }}
        />
        <form className="dn-import__link" onSubmit={open}>
          <TextField
            label={text.link}
            value={link}
            onChange={onLinkChange}
            hint={said ? undefined : text.linkHint}
            invalid={problem?.way === 'link'}
            readOnly={held}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="go"
          />
          <OptionButton submit disabled={held || link.trim() === ''}>
            {text.open}
          </OptionButton>
        </form>
        {held ? (
          <p key="coming" className="dn-note" role="status">
            {coming}
          </p>
        ) : said ? (
          <p key="problem" className="dn-note dn-note--error" role="alert">
            {said}
          </p>
        ) : (
          <p key="nothing" className="dn-note" />
        )}
        <div className="dn-foot dn-foot--even">
          <OptionButton onClick={onBack}>{back}</OptionButton>
          <OptionButton primary disabled>
            {text.entry}
          </OptionButton>
        </div>
      </div>
    </>
  )
}

interface FoundProps {
  incoming: IncomingCharacter
  serial: number
  told: Told
  notKept: Extract<WriteResult, { ok: false }>['reason'] | undefined
  /** It was kept and sinks into the den: nothing more may be pressed. */
  held: boolean
  still: boolean
  messages: Messages
  onKeep: () => void
  onOpen: (id: string) => void
  onBack: () => void
}

/**
 * A character read, on the den's inside as the list shows one (decision 334):
 * its small sheet and itself on its ground. New here: IMPORT. Here already as
 * it is: SHEET. Here already otherwise (decision 335): both copies' figures on
 * the small sheet, SHEET under it for the copy kept here, and REPLACE, put
 * forward only when the copy coming in is more recent or the one here cannot
 * be read.
 */
function Found({ incoming, serial, told, notKept, held, still, messages, onKeep, onOpen, onBack }: FoundProps) {
  const text = messages.import
  const { character, kept, standing } = incoming
  const [ground, setGround] = useState<HTMLElement | null>(null)
  const apart = standing !== 'new' && standing !== 'same'
  const face = apart ? compared(character, kept, messages) : told.face
  const said = standing === 'new' ? text.ready(character.nickname) : standing === 'same' ? text.same(character.nickname) : text.verdict[standing]
  const open = (): void => onOpen(character.id)

  return (
    <>
      <DenInside under={ground} />
      <div className="dn-carousel dn-import__found">
        <h2 className="dn-visually-hidden" tabIndex={-1} data-page-heading>
          {text.title}
        </h2>
        <div className="dn-carousel__sides">
          <div className={`dn-carousel__side${apart ? '' : ' dn-import__side--alone'}`}>
            <CharacterCard id={`${character.id} ${String(serial)}`} face={face} direction={1} levelLabel={messages.characters.level} still={still} />
            {apart && (
              <OptionButton secondary disabled={held} onClick={open}>
                {messages.characters.sheet}
              </OptionButton>
            )}
          </div>
          <Showcase shown={told.member} direction={1} still={still} onGround={setGround} />
        </div>
        <p className={`dn-note${notKept ? ' dn-note--error' : ''}`} role={notKept ? 'alert' : undefined}>
          {notKept ? `${messages.saving[notKept]} ${messages.saving.file}` : said}
          {incoming.otherGameData && <span className="dn-note--error"> {messages.sheet.otherData}</span>}
        </p>
        <div className="dn-foot dn-foot--even">
          <OptionButton disabled={held} onClick={onBack}>
            {messages.nav.back}
          </OptionButton>
          {standing === 'new' ? (
            <OptionButton primary disabled={held} onClick={onKeep}>
              {text.entry}
            </OptionButton>
          ) : standing === 'same' ? (
            <OptionButton primary onClick={open}>
              {messages.characters.sheet}
            </OptionButton>
          ) : (
            <OptionButton primary={standing === 'newer' || standing === 'unreadable'} disabled={held} onClick={onKeep}>
              {text.replace}
            </OptionButton>
          )}
        </div>
      </div>
    </>
  )
}

/** The small sheet of two copies of one character (decision 335): its name, then each figure of the copy kept here and of the one coming in. */
function compared(character: CharacterDocument, kept: CharacterDocument | undefined, messages: Messages): CardFace {
  const figures: { label: string; of: (copy: CharacterDocument) => number }[] = [
    { label: messages.battle.level, of: (copy) => copy.level },
    { label: messages.sheet.exp, of: (copy) => copy.exp },
    { label: messages.battle.hp, of: (copy) => copy.hp },
    { label: messages.sheet.moneyLabel, of: (copy) => copy.money },
  ]
  return {
    kind: 'compare',
    name: character.nickname,
    dead: character.condition.state === 'dead' ? messages.sheet.dead : undefined,
    columns: [messages.import.columns.here, messages.import.columns.coming],
    figures: figures.map(({ label, of }) => ({ label, here: kept ? String(of(kept)) : messages.sheet.noFigure, coming: String(of(character)) })),
  }
}
