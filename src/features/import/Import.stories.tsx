import type { Meta, StoryObj } from '@storybook/react-vite'
import { useEffect, useState } from 'react'
import type { DataPack } from '../../data/types'
import { sampleCharacter, sampleRules } from '../../domain/samples'
import type { CharacterDocument } from '../../shared/schema/character'
import type { Stored } from '../../storage/library'
import { DualScreenFrame, QrCode } from '../../ui'
import { Device, Note, Phone, usePack } from '../../ui/stories/board'
import { CharacterList } from '../characters/CharacterList'
import { castOf } from '../characters/cast'
import { FEW, useEntries } from '../characters/samples'
import type { CameraProblem, CameraProps } from '../scan/camera'
import { ImportCharacter } from './ImportCharacter'
import type { Incoming, IncomingProblem, Standing } from './incoming'

interface Args {
  /** How the character read stands against the copy kept here. */
  standing: Standing
  /** Its species: a small Pokémon and large ones, to see each on the den. */
  species: 'charizard' | 'pikachu' | 'onix' | 'mewtwo'
  /** What went wrong with the link, for the story of problems. */
  problem: IncomingProblem
  /** What the pretend camera does. */
  camera: 'works' | CameraProblem
  /** The window's width: a small phone's, a phone's, a computer's at the DS's widest. */
  width: 320 | 412 | 480
}

const HEIGHT = { 320: 568, 412: 839, 480: 760 } as const

/** The character read on the board: the sample character, of the species asked. */
function sampleIncoming(pack: DataPack, species: Args['species']): CharacterDocument {
  return { ...sampleCharacter(pack, 50, 'Braise', 6, 12), species }
}

/** The copy of it kept here, as the standing asked has it. */
function keptCopy(character: CharacterDocument, standing: Standing): CharacterDocument | undefined {
  if (standing === 'newer') return { ...character, level: 48, exp: 110_800, hp: 31, money: 39_100 }
  if (standing === 'older') return { ...character, level: 51, exp: 133_000, hp: 157, money: 52_400 }
  if (standing === 'differs') return { ...character, hp: 12, money: 47_900 }
  if (standing === 'same') return character
  return undefined
}

/** What a reading gives on the board: the sample character, standing as asked against a copy kept here. */
function sampleReading(pack: DataPack, character: CharacterDocument, standing: Standing): Incoming {
  const kept = keptCopy(character, standing)
  return { ok: true, character, rules: sampleRules(pack, 2, 2, 4), otherGameData: false, standing, ...(kept ? { kept } : {}) }
}

/** The board has no camera: a picture of a QR code stands in for it, and a tap on it acts as if the code had been read. */
function PretendCamera({ onText, onProblem, behaviour }: CameraProps & { behaviour: Args['camera'] }) {
  useEffect(() => {
    if (behaviour !== 'works') onProblem(behaviour)
  }, [behaviour, onProblem])
  return (
    <button type="button" onClick={() => onText('a code')} style={{ display: 'grid', placeItems: 'center', width: '100%', height: '100%', background: '#6b6257' }}>
      <span style={{ height: '70%', aspectRatio: 1, transform: 'rotate(-4deg)' }}>
        <QrCode text="https://denborn-website.kori-san.workers.dev/#DNC1.EXAMPLEEXAMPLEEXAMPLEEXAMPLEEXAMPLE" label="A QR code" tooLong="" />
      </span>
    </button>
  )
}

interface OnBoardProps extends Args {
  /** The screen the story opens on. */
  start: 'list' | 'import'
  /** The import screen opens on a character's link: one that reads, or one that does not. */
  arrivedWith?: 'character' | 'problem'
}

/**
 * The import screen and the list of characters it is opened from, in the
 * app's own frame, with characters kept in memory: what is imported joins
 * them, and is the one the list shows.
 */
function ImportOnBoard({ standing, species, problem, camera, width, start, arrivedWith }: OnBoardProps) {
  const pack = usePack()
  const incoming = sampleIncoming(pack, species)
  const samples = useEntries(FEW, false)
  const copy = keptCopy(incoming, standing)
  const [entries, setEntries] = useState<readonly Stored<CharacterDocument>[]>(() => (copy ? [...samples, { id: copy.id, read: { ok: true, value: copy }, raw: '' }] : samples))
  const [at, setAt] = useState(start)
  const [shown, setShown] = useState<string>()
  const [pressed, setPressed] = useState<string>()
  const read = (): Incoming => (arrivedWith === 'problem' ? { ok: false, problem } : sampleReading(pack, incoming, standing))
  return (
    <>
      <Device width={width} height={HEIGHT[width]}>
        <DualScreenFrame route={at} depth={at === 'list' ? 1 : 2}>
          {at === 'list' ? (
            <CharacterList
              pack={pack}
              entries={entries}
              kept
              shown={shown}
              onShow={setShown}
              onBack={() => setPressed('BACK')}
              onNew={() => setPressed('NEW')}
              onImport={() => setAt('import')}
              onOpen={(id) => setPressed(`SHEET of ${id}`)}
            />
          ) : (
            <ImportCharacter
              pack={pack}
              arrivedWith={arrivedWith}
              cast={castOf(entries, pack)}
              readFile={read}
              readCode={read}
              textOfFile={() => Promise.resolve('a file')}
              camera={(props) => <PretendCamera {...props} behaviour={camera} />}
              onKeep={(kept) => {
                setEntries((before) => [...before.filter((entry) => entry.id !== kept.character.id), { id: kept.character.id, read: { ok: true, value: kept.character }, raw: '' }])
                setShown(kept.character.id)
                return { ok: true }
              }}
              onKept={() => setAt('list')}
              onOpen={(id) => setPressed(`SHEET of ${id}`)}
              onBack={() => setAt('list')}
            />
          )}
        </DualScreenFrame>
      </Device>
      {pressed && <Note>You pressed {pressed}.</Note>}
    </>
  )
}

function Import(args: OnBoardProps) {
  return (
    <Phone>
      {/* A new key makes the screen start over when a control changes what it is given. */}
      <ImportOnBoard key={`${args.standing}-${args.species}-${args.problem}-${args.camera}-${String(args.width)}`} {...args} />
    </Phone>
  )
}

const meta = {
  title: 'Screens/Import a character',
  component: Import,
  args: { standing: 'new', species: 'charizard', problem: 'rulesUnknown', camera: 'works', width: 412, start: 'import' },
  argTypes: {
    standing: { control: 'inline-radio', options: ['new', 'same', 'newer', 'older', 'differs', 'unreadable'] },
    species: { control: 'inline-radio', options: ['charizard', 'pikachu', 'onix', 'mewtwo'] },
    problem: { control: 'select', options: ['notACharacter', 'creationLink', 'campaignFile', 'tooLarge', 'damaged', 'newer', 'rulesUnknown', 'invalid'] },
    camera: { control: 'inline-radio', options: ['works', 'denied', 'none', 'unsupported'] },
    width: { control: 'inline-radio', options: [320, 412, 480] },
    start: { control: false },
    arrivedWith: { control: false },
  },
} satisfies Meta<typeof Import>
export default meta
type Story = StoryObj<typeof meta>

/** The whole way, from the list: IMPORT, a character read, kept, and shown on the list. */
export const FromTheList: Story = {
  args: { start: 'list' },
  render: (args) => (
    <>
      <Import {...args} />
      <Note>
        From the list of characters, IMPORT (decision 334). The den on the top screen carries on: its light turns blue in four steps, and
        each character on the plain stops, turns to the den, a “!” over it, then walks on. The bottom screen stays the den’s inside, which
        does not move: the list’s pieces fly out and the import’s fly in. FILE, or a code and OPEN, reads the sample character, which comes
        in as data (decision 355): two of the Poké Transfer’s rings fall onto the den; the light surges, streaks run down it, and the
        character’s squares rain down and stack from its feet up, a ring riding the top (the download bar); whole, in cyan lines, it
        glitches; a white line goes down it and gives it its colours; it flashes, lands with a hop, and its rings thin out. It waits on the
        den with a cyan rim, now and then glitching, while the bottom screen shows it as the list shows one. IMPORT: it glitches hard and its
        squares are sucked into the pit; the list comes back, the den pink again, the one imported shown.
      </Note>
    </>
  ),
}

/** The ways in. */
export const WaysIn: Story = {
  render: (args) => (
    <>
      <Import {...args} />
      <Note>
        The ways in, over the den’s inside: its file and its QR code on creation’s own keys (decision 354), its link or code under them, then a
        line for what went wrong with the last way tried, and the foot: BACK, and IMPORT shut until a character is read. Here every way reads
        the same sample character; the camera is pretend.
      </Note>
    </>
  ),
}

/** What was read comes down the light, then is shown. The controls set how it stands against a copy kept here, and its species. */
export const Found: Story = {
  args: { arrivedWith: 'character' },
  render: (args) => (
    <>
      <Import {...args} />
      <Note>
        A character read, as when its link is opened from outside the app. It comes in as data down the blue light (decision 355); once it
        stands on the den it is shown below. New here: IMPORT. Here already as it is: SHEET. Here already otherwise (decisions
        107 and 335): its small sheet holds both copies’ figures, the line under says which is more recent, SHEET under the small sheet opens
        the copy kept here, and REPLACE takes IMPORT’s place, put forward when the copy coming in is the more recent. Set{' '}
        <code>standing</code> and <code>species</code> below.
      </Note>
    </>
  ),
}

/** Scanning: the camera comes onto the bottom screen. */
export const Scanning: Story = {
  render: (args) => (
    <>
      <Import {...args} />
      <Note>
        Scanning (decision 336). The camera’s picture comes onto the bottom screen, with a frame to aim into; the blue den stays on top. On
        the board a still picture stands in for the camera: tap it to act as if the code had been read. Set <code>camera</code> below to see
        what is said when the camera cannot be used.
      </Note>
    </>
  ),
  // Opens the scanner as a tap on its button would, once the game data has loaded and the screen is there.
  play: async ({ canvasElement }) => {
    for (let tries = 0; tries < 100; tries++) {
      const scan = canvasElement.querySelector<HTMLButtonElement>('.dn-import__keys button:last-child')
      if (scan) {
        scan.click()
        return
      }
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  },
}

/** What is said when what was given cannot be taken in. */
export const Problems: Story = {
  args: { arrivedWith: 'problem' },
  render: (args) => (
    <>
      <Import {...args} />
      <Note>
        When what was given cannot be taken in, the way that was tried says why: the link in its field, the file and the camera on the line
        under the field. Set <code>problem</code> below to read each reason.
      </Note>
    </>
  ),
}

/** On the narrowest phone. */
export const SmallPhone: Story = { args: { width: 320, start: 'list' } }
