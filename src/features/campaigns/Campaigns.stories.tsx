import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { sampleRules } from '../../domain/samples'
import { useMessages } from '../../i18n'
import { CAMPAIGN_SCHEMA_VERSION, type CampaignDocument } from '../../shared/schema/campaign'
import { DualScreen, OptionButton, Screen, StepHeader } from '../../ui'
import { Note, Phone, usePack } from '../../ui/stories/board'
import { CampaignEditor, type RuleId } from './CampaignEditor'
import { CampaignList } from './CampaignList'
import { type FormsRuling, FormsRule } from './FormsRule'
import { ImportCampaign } from './ImportCampaign'
import { RemoveCampaign } from './RemoveCampaign'
import type { IncomingCampaignResult } from './incoming-campaign'

interface Args {
  /** A campaign already saved, or one being set for the first time. */
  saved: boolean
  /** The rule the page opens on, when it opens on one. */
  opened?: RuleId
}

function Editor({ saved, opened }: Args) {
  const pack = usePack()
  const [rule, setRule] = useState<RuleId | undefined>(opened)
  const [campaign, setCampaign] = useState<CampaignDocument | undefined>(() =>
    saved
      ? { kind: 'denborn.campaign', schemaVersion: CAMPAIGN_SCHEMA_VERSION, id: 'Hn4wB9cE2yU6sJ5d', revision: 2, dataPackVersion: pack.version, name: 'Les Égarés de Denborn', rulesHistory: [{ ...sampleRules(pack, 2, 2, 4), version: 1 }], characters: [], encounters: [] }
      : undefined,
  )
  return (
    <Phone>
      <CampaignEditor
        pack={pack}
        campaign={campaign}
        rule={rule}
        onRule={setRule}
        newId={() => 'Hn4wB9cE2yU6sJ5d'}
        onSave={(made) => {
          setCampaign(made)
          return { ok: true }
        }}
        origin="https://denborn-website.kori-san.workers.dev"
        onCopy={() => Promise.resolve(true)}
        onSaveFile={() => undefined}
        onRemove={() => undefined}
        onHost={() => undefined}
        onEncounters={() => undefined}
        onBack={() => undefined}
      />
    </Phone>
  )
}

const meta = {
  title: 'Screens/Campaign rules',
  component: Editor,
  args: { saved: false },
} satisfies Meta<typeof Editor>
export default meta
type Story = StoryObj<typeof meta>

/** A campaign being set for the first time. */
export const NewCampaign: Story = {
  render: (args) => (
    <>
      <Editor {...args} />
      <Note>
        A campaign’s page (decision 113): one row per rule. A tap on a row opens that rule alone, and DONE comes back here. Natures and
        moves have no default and say TO CHOOSE; the starting level and Pokédollars show 5 and 300 (decisions 114 and 316); every role
        is on (decision 310), so the game master’s own item packs may wait: with every role off and no pack, Item packs says TO ADD.
        SAVE THE RULES lights up once nothing is left to choose. Open Pokémon to try the filters of decision 112: set some, then KEEP ONLY
        THE SHOWN makes the Pokémon shown the playable ones in one tap (decision 129).
      </Note>
    </>
  ),
}

/** The campaign's rule on forms, in the editor's frame as it would be opened: on the board until the owner rules on it. */
function Forms() {
  const messages = useMessages()
  const [chosen, setChosen] = useState<FormsRuling>('free')
  const title = messages.campaigns.forms.title
  return (
    <Phone>
      <DualScreen depth={1}>
        <Screen kind="scene" label={title}>
          <div className="dn-lineup" />
        </Screen>
        <Screen kind="menu" label={title} scrolls>
          <StepHeader title={title} />
          <FormsRule chosen={chosen} onChange={setChosen} messages={messages} />
          <div className="dn-foot">
            <OptionButton primary onClick={() => undefined}>
              {messages.campaigns.done}
            </OptionButton>
          </div>
        </Screen>
      </DualScreen>
    </Phone>
  )
}

/** Whether forms change freely in a session, or on the game master's offer. */
export const FormsRuleStory: Story = {
  name: 'To decide: the rule on forms',
  render: () => (
    <>
      <Forms />
      <Note>
        <strong>To decide: the campaign’s rule on forms (decision 389).</strong> One more rule of a campaign’s page, after Moves: whether a
        form that can be changed (Rotom’s, the Therian forms, Kyurem’s fusions) changes freely from the session’s hub, the default of a new
        campaign and of every campaign made before, or only when the game master offers it, to one character, once. A form an item or a move
        gives follows them whatever is chosen (decision 431). Once ruled, its row joins the page, and a creation link carries it.
      </Note>
    </>
  ),
}

/** The Pokémon players may create, with the filters that narrow the list. */
export const PlayablePokemon: Story = {
  name: 'Playable Pokémon',
  args: { opened: 'species' },
  render: (args) => (
    <>
      <Editor {...args} />
      <Note>
        The Pokémon players may create (decision 112): every Pokémon of the game data, ticked or not, in National Pokédex order. FILTERS
        opens what narrows the list; with nine generations in the game data (decisions 378 and 387) the first of them is the generation a Pokémon
        was brought in by: ANY, or one of them, in the manner of the other filters. A filter only changes what is shown: KEEP ONLY THE
        SHOWN, ADD THE SHOWN and REMOVE THE SHOWN are what change the campaign (decision 129). For a campaign of the first two generations:
        GEN 1, KEEP ONLY THE SHOWN, then GEN 2, ADD THE SHOWN.
      </Note>
    </>
  ),
}

/** A campaign already saved: its creation link and QR code stand under its rules. */
export const SavedCampaign: Story = {
  args: { saved: true },
  render: (args) => (
    <>
      <Editor {...args} />
      <Note>
        A saved campaign. Under its rules: HOST A SESSION, then ENCOUNTERS with how many are prepared (decision 143), the creation link as
        a QR code and as text, a button to copy it, and the campaign’s file. While a session of the campaign is being hosted from this
        device, the first button reads BACK TO THE SESSION with its code. Change a rule and all of it gives way to “Changes not saved yet”
        until the rules are saved again, which makes the next version.
      </Note>
    </>
  ),
}

function Campaigns() {
  const pack = usePack()
  const kept = (id: string, name: string, version: number, species: number): CampaignDocument => ({
    kind: 'denborn.campaign',
    schemaVersion: CAMPAIGN_SCHEMA_VERSION,
    id,
    revision: version,
    dataPackVersion: pack.version,
    name,
    rulesHistory: [{ ...sampleRules(pack, 2, 2, 4, species), version }],
    characters: [], encounters: [],
  })
  const entries = [kept('Hn4wB9cE2yU6sJ5d', 'Les Égarés de Denborn', 3, 151), kept('q8Zr3vX1mK7pL0aT', 'Night Shift', 1, 47)].map((campaign) => ({ id: campaign.id, read: { ok: true as const, value: campaign }, raw: '' }))
  return (
    <Phone>
      <CampaignList entries={[...entries, { id: 'broken', read: { ok: false, reason: 'not-this-kind' }, raw: '' }]} onBack={() => undefined} onNew={() => undefined} onImport={() => undefined} onOpen={() => undefined} />
    </Phone>
  )
}

/** The campaigns a device keeps as their game master: the way in from the home's Campaigns. */
export const List: Story = {
  render: () => (
    <>
      <Campaigns />
      <Note>The list of campaigns, built like the list of characters: a row opens the campaign’s page, NEW starts one.</Note>
    </>
  ),
}

function Importing({ standing }: { standing: 'new' | 'newer' }) {
  const pack = usePack()
  const made = (version: number, species: number, startingLevel: number): CampaignDocument => ({
    kind: 'denborn.campaign',
    schemaVersion: CAMPAIGN_SCHEMA_VERSION,
    id: 'Hn4wB9cE2yU6sJ5d',
    revision: version,
    dataPackVersion: pack.version,
    name: 'Les Égarés de Denborn',
    rulesHistory: [{ ...sampleRules(pack, 2, 2, 4, species), version, startingLevel }],
    characters: [], encounters: [],
  })
  const read = (): IncomingCampaignResult => ({ ok: true, campaign: made(3, 151, 20), otherGameData: false, standing, ...(standing === 'newer' ? { kept: made(2, 120, 5) } : {}) })
  return (
    <Phone>
      <ImportCampaign read={read} textOfFile={() => Promise.resolve('a file')} onKeep={() => ({ ok: true })} onOpen={() => undefined} onBack={() => undefined} />
    </Phone>
  )
}

/** Importing and removing a campaign follow the characters' screens (decisions 117 and 118). */
export const ImportAndRemove: Story = {
  render: () => (
    <>
      <Importing standing="new" />
      <Importing standing="newer" />
      <Phone>
        <RemoveCampaign name="Les Égarés de Denborn" onSaveFile={() => undefined} onRemove={() => undefined} onKeep={() => undefined} />
      </Phone>
      <Note>
        A campaign comes in by its file only: choose a file on either of the first two phones to see it read (the first as new here, the
        second as more recent than the copy kept). The third phone is the question asked before a campaign is removed; the way there is
        at the end of a saved campaign’s page.
      </Note>
    </>
  ),
}
