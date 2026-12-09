import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { sampleRules } from '../../domain/samples'
import { CAMPAIGN_SCHEMA_VERSION, type CampaignDocument } from '../../shared/schema/campaign'
import type { CampaignLook } from '../../shared/schema/look'
import type { Stored } from '../../storage/library'
import { DualScreenFrame } from '../../ui'
import { Device, Note, Phone, usePack } from '../../ui/stories/board'
import { sampleFord, sampleQuarry } from '../encounters/samples'
import { CampaignDex } from './CampaignDex'
import { CampaignImport } from './CampaignImport'
import { CampaignSelection } from './CampaignSelection'
import { CampaignSetup } from './CampaignSetup'
import type { IncomingCampaignResult } from './incoming-campaign'

/** Campaigns for the board, each with a look of its own: every kind of icon, panels from several sides of the screen, one with no look at all. */
const KEPT: readonly { id: string; name: string; version: number; species: number; look: CampaignLook }[] = [
  { id: 'Hn4wB9cE2yU6sJ5d', name: 'Les Égarés de Denborn', version: 3, species: 151, look: { icon: { kind: 'sprite', species: 'umbreon' }, cutscenes: ['pokewood-24', 'pokewood-39'], scene: 'forest' } },
  { id: 'q8Zr3vX1mK7pL0aT', name: 'Night Shift', version: 1, species: 47, look: { icon: { kind: 'item', item: 'lightball' }, cutscenes: ['pokewood-75'], scene: 'city' } },
  { id: 'b2Kt7wQ9nL4xD6eR', name: 'Kanto', version: 2, species: 1025, look: { icon: { kind: 'pokemon', species: 'pikachu' }, cutscenes: ['pokewood-39'], scene: 'meadow' } },
  { id: 'm5Yp1cV8sJ3hG0zA', name: 'La très longue campagne des héros oubliés du val perdu', version: 7, species: 12, look: { cutscenes: ['pokewood-60'], scene: 'desert' } },
  { id: 'r9Fd4uB6tN2kW8oE', name: 'Sans image', version: 1, species: 386, look: { cutscenes: [], scene: 'forest' } },
]

function useCampaigns(): Stored<CampaignDocument>[] {
  const pack = usePack()
  const kept = KEPT.map(
    ({ id, name, version, species, look }): CampaignDocument => ({
      kind: 'denborn.campaign',
      schemaVersion: CAMPAIGN_SCHEMA_VERSION,
      id,
      revision: version,
      dataPackVersion: pack.version,
      name,
      look,
      rulesHistory: [{ ...sampleRules(pack, 4, species), version }],
      characters: [],
      encounters: [],
    }),
  )
  return [...kept.map((campaign) => ({ id: campaign.id, read: { ok: true as const, value: campaign }, raw: '' })), { id: 'broken', read: { ok: false as const, reason: 'not-this-kind' as const }, raw: '' }]
}

function Selection({ none = false }: { none?: boolean }) {
  const pack = usePack()
  const campaigns = useCampaigns()
  const [shown, setShown] = useState<string>()
  const [said, setSaid] = useState('')
  return (
    <Phone>
      <Note>
        Decisions 572, 573 and 585 to 591, to be judged here: the campaigns. The den of every page on the top screen, raging; inside the den on the bottom screen, a
        carousel of the campaigns, one shown large at a time with its icon and its name, “Rules version N · M Pokémon” under it, a strip of their icons, and last a
        green way to a new one. Turn it (the arrows, a drag, the strip, the left and right keys): the cutscene and the name of the one shown come onto the top screen
        from the panel’s own side. A press on the one shown opens it; HOST hosts a session of it, and is off on the new one and on one that cannot be read. The
        keys are BACK, HOST in red, NEW and IMPORT (decision 598); a campaign with no icon shows the unknown Pokémon’s question mark (decision 600). {said}
      </Note>
      <Device width={412} height={660}>
        <DualScreenFrame route="campaigns" depth={1}>
          <CampaignSelection
            pack={pack}
            entries={none ? [] : campaigns}
            shown={shown}
            onShow={setShown}
            onBack={() => setSaid('BACK was pressed.')}
            onNew={() => setSaid('A new campaign was asked for.')}
            onImport={() => setSaid('IMPORT was pressed.')}
            onOpen={(id) => setSaid(`The campaign ${id} was opened.`)}
            onHost={(id) => setSaid(`A session of ${id} was asked for.`)}
          />
        </DualScreenFrame>
      </Device>
    </Phone>
  )
}

type Reading = 'new' | 'same' | 'newer' | 'older' | 'problem'

function Importing() {
  const pack = usePack()
  const campaigns = useCampaigns()
  const [reading, setReading] = useState<Reading>('new')
  const [said, setSaid] = useState('')
  const coming = campaigns[0]?.read.ok ? campaigns[0].read.value : undefined
  if (!coming) return null
  const before: CampaignDocument = { ...coming, revision: coming.revision - 1, rulesHistory: coming.rulesHistory.map((rules) => ({ ...rules, version: 2, species: rules.species.slice(0, 120), startingLevel: 5 })), encounters: [] }
  const read = (): IncomingCampaignResult =>
    reading === 'problem'
      ? { ok: false, problem: 'characterFile' }
      : { ok: true, campaign: coming, otherGameData: reading === 'older', standing: reading, ...(reading === 'new' ? {} : { kept: reading === 'same' ? coming : before }) }
  return (
    <Phone>
      <Note>
        Decisions 117 and 584, to be judged here: a campaign taken in from its file, on the campaigns’ own den. Press FILE and pick any file: the board reads it as
        the case chosen below. The campaign read comes onto the top screen with its cutscene and its title; inside the den, what is told of it (the copy kept here
        beside the one coming in) and itself as the carousel shows one. New here: ADD IT. Here already as it is: OPEN IT. Here already otherwise: REPLACE or KEEP,
        the more recent copy put forward. Every word is one the app already has. {said}
      </Note>
      <div className="sb-tools">
        {(['new', 'same', 'newer', 'older', 'problem'] as const).map((one) => (
          <button key={one} type="button" disabled={reading === one} onClick={() => setReading(one)}>
            {one}
          </button>
        ))}
      </div>
      <Device width={412} height={660}>
        <DualScreenFrame route="campaigns" depth={2}>
          <CampaignImport
            key={reading}
            pack={pack}
            read={read}
            textOfFile={() => Promise.resolve('a file')}
            onKeep={() => {
              setSaid('The campaign was kept.')
              return { ok: true }
            }}
            onOpen={(id) => setSaid(`The campaign ${id} was opened.`)}
            onBack={() => setSaid('BACK was pressed.')}
          />
        </DualScreenFrame>
      </Device>
    </Phone>
  )
}

function Making({ changing = false }: { changing?: boolean }) {
  const pack = usePack()
  const campaigns = useCampaigns()
  const [said, setSaid] = useState('')
  const [full, setFull] = useState(false)
  // A campaign kept with a look, a few objects and some of its classes: what SAVE changes.
  const kept = campaigns[0]?.read.ok ? campaigns[0].read.value : undefined
  if (changing && !kept) return null
  return (
    <Phone>
      <Note>
        Decisions 575 to 578, to be judged here: a campaign {changing ? 'being changed (the EDIT key of its sheet)' : 'being made'}, in a Pokédex. The top screen is the
        place its pages show, with its cutscene and its name as they are set; the bottom one has four parts, in any order. INFOS: its name, and a key each for the
        scene, the cutscene and the icon, each opening its wheel. POKÉMON: the keys of the filters, how many Pokémon they leave, and HANDPICK on the foot. CHARACTER:
        the level and the Pokédollars in boxes, three keys through their options, the classes on a wheel. OBJECTS: every item on a wheel, how many of the one in the
        middle in a box. Everything but the name has a value: type a name and FINISH is lit. The arrow at the top left leaves, and asks first once something
        changed. {said}
      </Note>
      <div className="sb-tools">
        <button type="button" aria-pressed={full} onClick={() => setFull(!full)}>
          {full ? 'this device is full: a save fails' : 'a save is kept'}
        </button>
      </div>
      <Device width={412} height={660}>
        <DualScreenFrame route="campaigns" depth={2}>
          <CampaignSetup
            pack={pack}
            before={changing ? kept : undefined}
            newId={() => 'n3wC4mpa1gnId000'}
            onSave={(campaign) => {
              if (full) return { ok: false, reason: 'full' }
              const rules = campaign.rulesHistory.at(-1)
              setSaid(`Kept: “${campaign.name}”, rules version ${String(rules?.version)}, ${String(rules?.species.length)} Pokémon, ${String(rules?.items.length)} kinds of object.`)
              return { ok: true }
            }}
            onDone={() => undefined}
            onLeave={() => setSaid('The Pokédex was left with nothing kept.')}
          />
        </DualScreenFrame>
      </Device>
    </Phone>
  )
}

function Sheet({ bare = false }: { bare?: boolean }) {
  const pack = usePack()
  const campaigns = useCampaigns()
  const [said, setSaid] = useState('')
  const [hosting, setHosting] = useState(false)
  const [refused, setRefused] = useState(false)
  const kept = campaigns[0]?.read.ok ? campaigns[0].read.value : undefined
  if (!kept) return null
  const rules = kept.rulesHistory.at(-1)
  if (!rules) return null
  // Two encounters, one of them fought at night under rain: what the sheet tells of each.
  const campaign: CampaignDocument = bare ? kept : { ...kept, encounters: [{ ...sampleQuarry(pack, rules), scene: { background: 'earthy-cave', hour: 21, weather: 'rain' } }, sampleFord(pack, rules)] }
  return (
    <Phone>
      <Note>
        Decisions 575 and 581, to be judged here: a campaign’s sheet, in a Pokédex. The top screen is the place its pages show, with its cutscene and its title.
        First tab: HOST A SESSION (BACK TO THE SESSION while one is hosted), COPY THE LINK, SAVE ITS FILE, EDIT and REMOVE, what each does behind the (i); REMOVE
        asks first in a popup, YES or NO (decision 601). Second
        tab: its encounters on a wheel, the one in the middle told beside it, the green way to a new one last; OPEN, or a press on the middle row, opens it. Third
        tab: the creation link’s QR code, here on the bottom screen at 134 DS pixels (to be scanned with a phone: decision 581’s open question), what it is for and
        the link itself. {said}
      </Note>
      <div className="sb-tools">
        <button type="button" aria-pressed={hosting} onClick={() => setHosting(!hosting)}>
          {hosting ? 'a session is hosted' : 'no session is hosted'}
        </button>
        <button type="button" aria-pressed={refused} onClick={() => setRefused(!refused)}>
          {refused ? 'the browser refuses to copy' : 'the browser copies'}
        </button>
      </div>
      <Device width={412} height={660}>
        <DualScreenFrame route="campaigns" depth={2}>
          <CampaignDex
            pack={pack}
            campaign={campaign}
            origin="https://denborn-website.kori-san.workers.dev"
            hosting={hosting ? 'K7Q2' : undefined}
            onBack={() => setSaid('The sheet was left.')}
            onHost={() => setSaid('HOST was pressed.')}
            onCopy={() => Promise.resolve(!refused)}
            onSaveFile={() => setSaid('Its file was asked for.')}
            onEdit={() => setSaid('EDIT was pressed.')}
            onRemove={() => setSaid('YES was answered: the campaign is removed.')}
            onEncounter={(id) => setSaid(id === undefined ? 'A new encounter was asked for.' : `The encounter ${id} was opened.`)}
          />
        </DualScreenFrame>
      </Device>
    </Phone>
  )
}

const meta = { title: 'Screens/Campaigns', parameters: { layout: 'fullscreen' } } satisfies Meta

export default meta

export const TheCampaigns: StoryObj<typeof meta> = { name: 'The campaigns', render: () => <Selection /> }
export const NoCampaign: StoryObj<typeof meta> = { name: 'The campaigns, with none yet', render: () => <Selection none /> }
export const Import: StoryObj<typeof meta> = { name: 'Import a campaign', render: () => <Importing /> }
export const NewCampaign: StoryObj<typeof meta> = { name: 'A new campaign', render: () => <Making /> }
export const ChangedCampaign: StoryObj<typeof meta> = { name: 'A campaign being changed', render: () => <Making changing /> }
export const CampaignSheet: StoryObj<typeof meta> = { name: 'A campaign’s sheet', render: () => <Sheet /> }
export const CampaignSheetBare: StoryObj<typeof meta> = { name: 'A campaign’s sheet, with no encounter yet', render: () => <Sheet bare /> }
