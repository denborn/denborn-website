import type { Meta, StoryObj } from '@storybook/react-vite'
import { useEffect, useState } from 'react'
import { CAMPAIGN_CUTSCENES } from '../../data/cutscenes'
import { SAMPLE_CAMPAIGN, sampleRules } from '../../domain/samples'
import { encodeCreationCode, qrForm } from '../../shared/codec/codes'
import { Screen } from '../Screen'
import { CampaignCutIn, type CutInOf, CutscenePanel } from '../campaign-cut-in'
import { BarKey, CycleKey } from '../dex'
import { QrCode } from '../qr'
import { TitleScene } from '../title-scene'
import { Note, Phone, Section, useLocale, usePack } from './board'
import { en } from '../../i18n/en'
import { fr } from '../../i18n/fr'

/**
 * Campaigns for the board: a short name, an ordinary one, the longest a campaign may have, one with no cutscene and two
 * with several; their panels from every side of the screen a panel sits at.
 */
const CAMPAIGNS: readonly CutInOf[] = [
  { id: 'kanto', name: 'Kanto', cutscenes: ['pokewood-39'] },
  { id: 'night', name: 'Night Shift', cutscenes: ['pokewood-75'] },
  { id: 'egares', name: 'Les Égarés de Denborn', cutscenes: ['pokewood-24'] },
  { id: 'heart', name: 'Cœurs brisés', cutscenes: ['pokewood-38'] },
  { id: 'robot', name: 'F-00', cutscenes: ['pokewood-60'] },
  { id: 'horde', name: 'La horde', cutscenes: ['pokewood-19'] },
  { id: 'long', name: 'La très longue campagne des héros oubliés du val perdu', cutscenes: ['pokewood-61'] },
  { id: 'bare', name: 'Sans image', cutscenes: [] },
  // Several at once (decision 594): each at its own place, one after the other.
  { id: 'three', name: 'Trois à la fois', cutscenes: ['pokewood-24', 'pokewood-39', 'pokewood-19'] },
  { id: 'four', name: 'Quatre coins', cutscenes: ['pokewood-16', 'pokewood-14', 'pokewood-19', 'pokewood-38'] },
]

/** One campaign after another, with a moment of none between two, as a carousel that is turned and a room that is left. */
function useTurning(every: number): CutInOf | undefined {
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    const timer = window.setInterval(() => setTurn((before) => before + 1), every)
    return () => window.clearInterval(timer)
  }, [every])
  // After the last campaign none is shown: the cut-in leaving with nothing coming.
  return CAMPAIGNS[turn % (CAMPAIGNS.length + 1)]
}

function Kept() {
  return (
    <Phone>
      <Note>
        Decisions 574 and 586: the {CAMPAIGN_CUTSCENES.panels.length} panels of the Pokéwood sheet a campaign may have as its cutscene, each with the number it has on
        the sheet and the side of the screen it sits at (decision 585). The last nine came in after the others: a crowd’s and a woman’s silhouette, a girl’s outline, a
        hand, two statues, officers. tmp/campaigns-rework/panels.html shows the whole sheet with every number.
      </Note>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
        {CAMPAIGN_CUTSCENES.panels.map((panel) => (
          <figure key={panel.id} style={{ margin: 0 }}>
            <Screen kind="blank" label={panel.id}>
              <CampaignCutIn shown={{ id: panel.id, name: '', cutscenes: [panel.id] }} still />
            </Screen>
            <figcaption className="sb-note">
              {panel.id.replace('pokewood-', 'No. ')} · {panel.sits}
            </figcaption>
          </figure>
        ))}
      </div>
      <Section title="A panel alone, as a wheel’s row may show it">
        <CutscenePanel cutscene="pokewood-39" />
      </Section>
    </Phone>
  )
}

/** The den's light by turns, as the home is left for the campaigns and come back to: calm for a while, raging for a while. */
function useRageByTurns(calm: number, raging: number): 'den' | 'rage' {
  const [light, setLight] = useState<'den' | 'rage'>('den')
  useEffect(() => {
    const timer = window.setTimeout(() => setLight(light === 'den' ? 'rage' : 'den'), light === 'den' ? calm : raging)
    return () => window.clearTimeout(timer)
  }, [light, calm, raging])
  return light
}

function Rage() {
  const turning = useRageByTurns(3000, 5000)
  return (
    <Phone>
      <Note>
        Decisions 572, 587 and 590: the den raging over the campaigns. “C, with the den’s pink light being wider and stronger, with swirls like a vortex”:
        its light climbs twice as fast and burns hotter; it is wider and stronger, a shaft of it on either side behind its own; four strands wind round it from its foot,
        wider and wider, as a whirlwind; what it lights throbs; the rain is driven twice as hard; a red bolt falls on it every 0.9 to 1.8 s, never two at once, and the
        ground jolts one pixel at each. On a page of the app each bolt is heard, as the home’s thunder (decision 591); the board plays no sound here. The den of every
        other page first, to compare; standing still last (reduced motion, or the Options’ switch).
      </Note>
      <Note>
        New, to be judged (the owner, 2026-12-09: “there is no raging motion when comming from main menu to compaign”): until now a den already on the screen was
        raging in one frame. Below, the den as the home has it for three seconds, then turned to its rage for five, by turns, as when CAMPAIGNS is pressed on the home
        and BACK on the campaigns. Turning to its rage: a red bolt falls on it at once and the ground jolts; the light on either side of its own rises out of the pit
        in 0.48 s, a row at a time, as the light itself rises in the title; the four strands climb it from its foot in 1.2 s, once round; its colour turns in four
        steps. Its rage leaving it: the side light and the strands sink back into the pit in 0.48 s. A den that comes raging from under the stripes, or on a visit
        that opens on the campaigns, rages whole at once, as before. With nothing moving it changes at once.
      </Note>
      <Section title="Turning to its rage, and back">
        <Screen kind="scene" label="The den turning to its rage">
          <TitleScene intro={false} still={false} lightning={false} light={turning} />
        </Screen>
      </Section>
      <Section title="The den of every page">
        <Screen kind="scene" label="The den">
          <TitleScene intro={false} still={false} lightning={false} />
        </Screen>
      </Section>
      <Section title="The den raging">
        <Screen kind="scene" label="The den raging">
          <TitleScene intro={false} still={false} lightning={false} light="rage" />
        </Screen>
      </Section>
      <Section title="Raging, with nothing moving">
        <Screen kind="scene" label="The den raging, still">
          <TitleScene intro={false} still lightning={false} light="rage" />
        </Screen>
      </Section>
    </Phone>
  )
}

function CutIns() {
  const shown = useTurning(2600)
  return (
    <Phone>
      <Note>
        Decisions 573, 585 and 592: a campaign’s cutscene and its name coming onto the top screen and leaving it. A panel sits where the games drew it for, against the
        edge or the corner of the screen its sides without a black border lay on, and slides in from that side and out by it. The name is its title, “a way more
        persona 5 x neo brutalsm vibe”: its lines on slanted bars, the first red, then ink and paper, each in a thick rim with a hard shadow, shot in from the left and
        from the right by turns, across the bottom of the screen, or across its top under a panel that sits at the bottom; it leaves with its panel. The
        screen turns through its campaigns, one every 2.6 s, as a carousel being turned; after the last none is shown, as when a player is let in. The last two
        have several cutscenes (decision 594): each at its own place, one after the other, a later one over an earlier one where two meet. A panel with one
        side on the screen’s edge stands in the middle of that edge: the sheet does not say where along it the games had it. “Sans image” has no cutscene: its
        panel is an empty frame, Denborn’s own.
      </Note>
      <Section title="Coming and going">
        <Screen kind="scene" label="A cut-in over the den">
          <TitleScene intro={false} still={false} lightning={false} light="rage" />
          <CampaignCutIn shown={shown} />
        </Screen>
      </Section>
      <Section title="With nothing moving">
        <Screen kind="scene" label="still">
          <TitleScene intro={false} still lightning={false} light="rage" />
          <CampaignCutIn shown={shown} still />
        </Screen>
      </Section>
      <Section title="A short name, an ordinary one, the longest; each side of the screen a panel sits at">
        {CAMPAIGNS.map((campaign) => (
          <Screen key={campaign.id} kind="scene" label={campaign.name}>
            <TitleScene intro={false} still lightning={false} light="rage" />
            <CampaignCutIn shown={campaign} still />
          </Screen>
        ))}
      </Section>
    </Phone>
  )
}

/** A key's options with their words, in the order a press goes through them. */
function optionsOf<Value extends string>(words: Readonly<Record<Value, string>>, order: readonly Value[]): { id: Value; word: string }[] {
  return order.map((id) => ({ id, word: words[id] }))
}

function Cycles() {
  const setup = (useLocale() === 'fr' ? fr : en).campaigns.setup
  const words = { ...setup.pokemon, all: setup.all, said: setup.said }
  const [stage, setStage] = useState<'any' | 'first' | 'final'>('any')
  const [legendary, setLegendary] = useState<'any' | 'only' | 'without'>('without')
  const [total, setTotal] = useState<'any' | 'atMost' | 'atLeast'>('any')
  return (
    <Phone>
      <Note>
        Decisions 577 and 588: a key that goes through its options, a bar of the Pokédex with a pip an option. Press one: it goes to its next option, the last giving
        way to the first, and its word turns as a flap. It is lit once it is set to anything but ALL. Between two keys that open a roulette (GENERATION, TYPES), as on a
        campaign’s Pokémon tab. In English and French (the board’s language switch): the options are the owner’s own words.
      </Note>
      <Screen kind="dex" label="A campaign’s Pokémon, its keys">
        <div className="dn-dex-filters">
          <BarKey name={words.generation} value={words.all} />
          <CycleKey<'any' | 'first' | 'final'> name={words.evolution} options={optionsOf(words.evolutions, ['any', 'first', 'final'])} value={stage} rest="any" onChange={setStage} said={words.said} />
          <CycleKey<'any' | 'only' | 'without'> name={words.legendary} options={optionsOf(words.legendaries, ['any', 'only', 'without'])} value={legendary} rest="any" onChange={setLegendary} said={words.said} />
          <CycleKey<'any' | 'atMost' | 'atLeast'> name={words.total} options={optionsOf(words.totals, ['any', 'atMost', 'atLeast'])} value={total} rest="any" onChange={setTotal} said={words.said} />
          <BarKey name={words.types} value={words.all} />
        </div>
      </Screen>
    </Phone>
  )
}

function QrSizes() {
  const pack = usePack()
  const origin = 'https://denborn-website.kori-san.workers.dev'
  const link = (items: number, everyOther: boolean): string => {
    const rules = sampleRules(pack, items)
    const species = everyOther ? rules.species.filter((_, at) => at % 2 === 0) : rules.species
    const look = { icon: { kind: 'sprite' as const, species: 'fletchinder' }, cutscenes: ['pokewood-24', 'pokewood-39'], scene: 'thunder-plains' }
    return qrForm(encodeCreationCode({ campaign: SAMPLE_CAMPAIGN, dataPackVersion: pack.version, rules: { ...rules, species }, look }, pack.species), origin)
  }
  const codes = [
    { name: 'A campaign of every Pokémon, with a look: 53 squares a side', text: link(0, false) },
    { name: 'One Pokémon in two and 50 kinds of object: 97 squares, the finest the app shows', text: link(50, true) },
  ]
  return (
    <Phone>
      <Note>
        To decide (decision 581): the creation link’s QR code moves from the top screen, where it is as tall as the screen (192 DS pixels), to a tab of the campaign’s
        sheet on the bottom screen, where the Pokédex’s two bars leave it 142. Each code is shown both ways: as today, then as it would be. On a narrow phone a square of
        the finest code is about 1.6 pixels of the device on the bottom screen, against 2.2 on the top one: scan both with your phone and say if the smaller one reads.
      </Note>
      {codes.map(({ name, text }) => (
        <Section key={name} title={name}>
          <Screen kind="scene" label="As today: the top screen">
            <div className="dn-lineup dn-lineup--code">
              <QrCode text={text} label={name} tooLong="Too long for a QR code" />
            </div>
          </Screen>
          <Screen kind="dex" label="As it would be: the bottom screen">
            <div style={{ position: 'absolute', right: 'calc(8 * var(--dn-u))', top: 'calc(25 * var(--dn-u))', width: 'calc(142 * var(--dn-u))' }}>
              <QrCode text={text} label={name} tooLong="Too long for a QR code" />
            </div>
          </Screen>
        </Section>
      ))}
    </Phone>
  )
}

const meta = { title: 'Components/A campaign’s look', parameters: { layout: 'fullscreen' } } satisfies Meta

export default meta

export const CutIn: StoryObj<typeof meta> = { name: 'A cut-in, coming and going', render: () => <CutIns /> }
export const RagingDen: StoryObj<typeof meta> = { name: 'The den raging', render: () => <Rage /> }
export const QrOnTheBottom: StoryObj<typeof meta> = { name: 'To decide: the QR code on the bottom screen', render: () => <QrSizes /> }
export const Cutscenes: StoryObj<typeof meta> = { name: 'The cutscenes', render: () => <Kept /> }
export const KeysThroughOptions: StoryObj<typeof meta> = { name: 'A key that goes through its options', render: () => <Cycles /> }
