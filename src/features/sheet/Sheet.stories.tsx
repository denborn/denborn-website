import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import type { DataPack } from '../../data/types'
import { pokemonNow } from '../../domain/pokemon-now'
import { sampleCharacter } from '../../domain/samples'
import { withPointsPlaced } from '../../domain/level-up'
import { type SheetNumbers, sheetNumbers } from '../../domain/sheet'
import { expForLevel } from '../../game-rules/exp'
import { maxPp } from '../../game-rules/pp'
import type { CharacterDocument } from '../../shared/schema/character'
import { DualScreenFrame, type GmaxLook } from '../../ui'
import { Device, Note, Phone, usePack } from '../../ui/stories/board'
import { useLanguage, useMessages } from '../../i18n'
import { Account } from '../account/Account'
import { PointsScreen } from '../progress/PointsScreen'
import { CharacterSheet } from './CharacterSheet'
import { PaperSheet } from './PaperSheet'
import { RemoveCharacter } from './RemoveCharacter'
import { SheetUnavailable } from './SheetUnavailable'
import type { SheetProblem } from './open-sheet'

const ORIGIN = 'https://denborn-website.kori-san.workers.dev'

interface Args {
  condition: 'standing' | 'downed' | 'dead'
  /** The window the DS is in. */
  width: number
}

/** The sample as it stands (paralysed, hurt), or brought down: no HP and no status left. */
function inCondition(character: CharacterDocument, condition: Args['condition']): CharacterDocument {
  if (condition === 'standing') return character
  const down: CharacterDocument = { ...character, hp: 0, condition: condition === 'downed' ? { state: 'downed', stacks: 2 } : { state: 'dead' } }
  delete down.status
  return down
}

/** The sample was made to measure codes, and its PP are any numbers; a sheet shows PP a move can have. */
function withPossiblePp(character: CharacterDocument, pack: DataPack): CharacterDocument {
  const moves = character.moves.map((slot) => {
    const move = pack.moves[slot.id]
    return move ? { ...slot, pp: Math.min(slot.pp, maxPp(move.pp, slot.ppUps, move.fixedPp)) } : slot
  })
  return { ...character, moves }
}

/** The sample of every story: a Pokémon at level 50 a little into its level, whose PP are ones its moves can have. */
function useSample(condition: Args['condition']): { pack: DataPack; character: CharacterDocument; numbers: SheetNumbers } | undefined {
  const pack = usePack()
  // Created on the board's day, three hours and twenty minutes in sessions (decision 328).
  const sample = withPossiblePp({ ...sampleCharacter(pack, 50, 'Braise', 6, 12), exp: expForLevel(50) + 3200, createdOn: '2026-11-20', sessionSeconds: 12_000 }, pack)
  const character = inCondition(sample, condition)
  const numbers = sheetNumbers(character, pack)
  return numbers && { pack, character, numbers }
}

const NO_WAY = { onBack: () => undefined, onSaveFile: () => undefined, onPrint: () => undefined, onRemove: () => undefined, onPlacePoints: () => undefined }

function Sheet({ condition, width }: Args) {
  const sample = useSample(condition)
  if (!sample) return null
  return (
    <Phone>
      <Device width={width} height={Math.round(width * 1.5) + 40}>
        <DualScreenFrame route="sheet" depth={0}>
          <CharacterSheet {...sample} origin={ORIGIN} {...NO_WAY} onPrint={() => window.print()} />
        </DualScreenFrame>
      </Device>
      <Note>
        A character’s sheet in the Pokédex of its creation: the same top screen, filled, with its HP and its condition on a band at the foot
        of the Pokémon’s plate; below, five tabs (decision 369): its profile, which it opens on (its Ability, its campaign, its EXP, the
        points still to place), its moves (on a wheel, each with its priority and whom it reaches beside it), its types against the
        others and its evolution, the Bag (a wheel of what it holds and carries, its Pokédollars, what the item in the middle does),
        and the ways to take it elsewhere, whose QR code takes the top screen. A tab is no step: the
        arrow at the start of the bar leaves the sheet, to where it was opened from. It only shows. The controls below set its condition and
        the window.
      </Note>
    </Phone>
  )
}

const meta = {
  title: 'Screens/Character sheet',
  component: Sheet,
  args: { condition: 'standing', width: 412 },
  argTypes: {
    condition: { control: 'inline-radio', options: ['standing', 'downed', 'dead'] },
    width: { control: 'inline-radio', options: [320, 412, 480] },
  },
} satisfies Meta<typeof Sheet>
export default meta

export const InAPokedex: StoryObj<typeof meta> = { name: 'In a Pokédex' }

/** Pokémon whose evolutions ask for more than a level, one for each way there is (decisions 379 to 382). */
const EVOLVING = ['eevee', 'tyrogue', 'lickitung', 'mantyke', 'kirlia', 'nincada', 'clamperl', 'pichu', 'primeape', 'stantler', 'pancham', 'milcery', 'gimmighoul', 'pawmo', 'bisharp', 'espurr'] as const

interface EvolvingArgs {
  pokemon: (typeof EVOLVING)[number]
  gender: 'M' | 'F'
  width: number
}

function Evolving({ pokemon, gender, width }: EvolvingArgs) {
  const pack = usePack()
  const species = pack.species[pokemon]
  if (!species) return null
  // At level 30, with its first two moves by level and what one of its evolutions spends in its Bag: one line reads as ready.
  const moves = species.learnset.filter((entry) => entry.level !== undefined && entry.level <= 30).slice(0, 2)
  const spent = species.evolutions.flatMap((evolution) => evolution.needs.flatMap((need) => (need.need === 'item' ? [need.item] : [])))[0]
  const character: CharacterDocument = {
    ...sampleCharacter(pack, 30, species.name.en, 0, 0),
    species: species.id,
    gender: species.genders.includes(gender) ? gender : (species.genders[0] ?? 'N'),
    ability: species.abilities[0] ?? '',
    moves: moves.map((entry) => ({ id: entry.move, ppUps: 0, pp: pack.moves[entry.move]?.pp ?? 1 })),
    bag: spent ? [{ item: spent, quantity: 1 }] : [],
    hp: 1,
  }
  // A move an evolution counts the uses of (decisions 397 and 398): seven of twenty done, to read on its line.
  const counted = species.evolutions.flatMap((evolution) => evolution.needs.flatMap((need) => (need.need === 'moveUses' ? [{ move: need.move, uses: 7 }] : [])))
  if (counted.length > 0) character.moveUses = counted
  delete character.status
  const numbers = sheetNumbers(character, pack)
  if (!numbers) return null
  return (
    <Phone>
      <Device width={width} height={Math.round(width * 1.5) + 40}>
        <DualScreenFrame route="sheet" depth={0}>
          <CharacterSheet key={`${pokemon} ${gender}`} pack={pack} character={character} numbers={numbers} origin={ORIGIN} {...NO_WAY} opening="species" />
        </DualScreenFrame>
      </Device>
      <Note>
        What a Pokémon evolves into, on the sheet’s tab of its types (decisions 379 to 382): each evolution with what it asks for, and
        “Ready.” once nothing is missing. A level; an item spent from its own Bag (a stone, the Linking Cord, the Soothe Bell for those the
        games evolve by friendship, the item the games want held); a move among its own; for Tyrogue, its own Attack against its Defense;
        for Mantyke, a Remoraid in the session’s party, which a sheet alone cannot know. A form only one gender takes is not listed for
        the other: set the gender below on Kirlia. Eevee has the most lines there are. The words are new: to be approved.
        New with Generations 6 to 9, to be approved (decisions 396 to 408): Eevee’s Sylveon asks “Knows: a Fairy move” beside the
        Soothe Bell; Pancham “In the party: a Dark Pokémon”, which a sheet alone cannot know; Milcery “With:” its seven Sweets, one to
        pick; Gimmighoul “With: 999 Pokédollars”; Primeape and Stantler count the uses of their move, “Uses of Rage Fist: 7/20”. Set
        the gender on Espurr: a female evolves into the female Meowstic (decision 409).
      </Note>
    </Phone>
  )
}

export const Evolutions: StoryObj<EvolvingArgs> = {
  args: { pokemon: 'eevee', gender: 'M', width: 412 },
  argTypes: { pokemon: { control: 'select', options: [...EVOLVING] }, gender: { control: 'inline-radio', options: ['M', 'F'] }, width: { control: 'inline-radio', options: [320, 412, 480] } },
  render: (args) => <Evolving {...args} />,
}

/** Pokémon in a form, and Pokémon whose evolutions are new with the forms (decisions 389, 392 and 424 to 430). */
const FORMED = {
  'Alolan Vulpix': { species: 'vulpix', form: 'vulpixalola' },
  'Unown B': { species: 'unown', form: 'unownb' },
  'Wash Rotom': { species: 'rotom', form: 'rotomwash' },
  'Pikachu': { species: 'pikachu' },
  'Spewpa': { species: 'spewpa' },
  'Rockruff': { species: 'rockruff' },
  'Rockruff Own Tempo': { species: 'rockruff', ability: 'owntempo' },
  'Toxel Bold': { species: 'toxel', nature: 'bold' },
  'Milcery': { species: 'milcery' },
  'Galarian Farfetchd crits': { species: 'farfetchd', form: 'farfetchdgalar', critsInOneFight: 2 },
  'Galarian Yamask HP lost': { species: 'yamask', form: 'yamaskgalar', hpLost: 30 },
  'White Striped Basculin recoil': { species: 'basculin', form: 'basculinwhitestriped', recoilTaken: 120 },
  'Arceus Flame Plate': { species: 'arceus', heldItem: 'flameplate' },
  'Giratina Griseous Core': { species: 'giratina', heldItem: 'griseouscore' },
  'Ogerpon Wellspring Mask': { species: 'ogerpon', heldItem: 'wellspringmask' },
  'Keldeo Secret Sword': { species: 'keldeo', move: 'secretsword' },
} as const satisfies Record<string, Chosen>

/** What a story's Pokémon is made of. */
interface Chosen {
  species: string
  form?: string
  ability?: string
  nature?: string
  heldItem?: string
  move?: string
  critsInOneFight?: number
  hpLost?: number
  recoilTaken?: number
}

interface FormedArgs {
  pokemon: keyof typeof FORMED
  page: 'profile' | 'species'
  width: number
}

function Formed({ pokemon, page, width }: FormedArgs) {
  const pack = usePack()
  const chosen: Chosen = FORMED[pokemon]
  const sample = sampleCharacter(pack, 30, 'Braise', 0, 0)
  const now = pokemonNow(pack, { species: chosen.species, gender: 'M', form: chosen.form })
  if (!now) return null
  // At level 30, with its first two moves by level, and in its Bag what an evolution spends: a line reads as ready.
  const moves = now.learnset.filter((entry) => entry.level !== undefined && entry.level <= 30).slice(0, 2)
  const spent = now.evolutions.flatMap((evolution) => evolution.needs.flatMap((need) => (need.need === 'item' ? [need.item] : need.need === 'anyItem' ? need.items.slice(0, 2) : [])))
  const character: CharacterDocument = {
    ...sample,
    species: chosen.species,
    ...(chosen.form ? { form: chosen.form } : {}),
    gender: now.genders.includes('M') ? 'M' : (now.genders[0] ?? 'N'),
    ability: chosen.ability ?? now.abilities[0] ?? '',
    nature: chosen.nature ?? sample.nature,
    moves: [...moves.map((entry) => entry.move), ...(chosen.move ? [chosen.move] : [])].map((id) => ({ id, ppUps: 0, pp: pack.moves[id]?.pp ?? 1 })),
    bag: [...new Set(spent)].map((item) => ({ item, quantity: 1 })),
    ...(chosen.heldItem ? { heldItem: chosen.heldItem } : {}),
    ...(chosen.critsInOneFight ? { critsInOneFight: chosen.critsInOneFight } : {}),
    ...(chosen.recoilTaken ? { recoilTaken: chosen.recoilTaken } : {}),
  }
  delete character.status
  const full = sheetNumbers(character, pack)?.stats.hp ?? 1
  const shown = { ...character, hp: Math.max(1, full - (chosen.hpLost ?? 0)) }
  const numbers = sheetNumbers(shown, pack)
  if (!numbers) return null
  return (
    <Phone>
      <Device width={width} height={Math.round(width * 1.5) + 40}>
        <DualScreenFrame route="sheet" depth={0}>
          <CharacterSheet key={`${pokemon} ${page}`} pack={pack} character={shown} numbers={numbers} origin={ORIGIN} {...NO_WAY} opening={page} />
        </DualScreenFrame>
      </Device>
      <Note>
        A Pokémon in a form (decision 389), new, to be approved: its picture, its icon, its types, stats, Abilities and moves are its form’s;
        its name is the form’s, as the games’ data has it (“Alolan Vulpix”, « Goupix d’Alola »); its Pokédex number stays its species’. A
        form that only looks different (Unown’s letters) is its species in all else. On the tab of its types, what it evolves into: a
        form’s own line (Alolan Vulpix into Alolan Ninetales). Evolutions alike into one species are one line that says how many forms
        there are to pick from at EVOLVE (Pikachu’s two Raichu, decision 392; Vivillon’s 19 patterns and Alcremie’s 63 looks, decisions
        426 and 427). New lines of what an evolution asks: “Ability: not Own Tempo” and “Ability: Own Tempo” (Lycanroc, decision 424),
        “Nature: …” (Toxtricity, decision 425), “Critical hits in one fight: 2/3” (decision 428), “HP lost: 30/49” (decision 429),
        “Recoil taken: 120/294” (decision 430). A form an item held or a move known gives is worked out, never kept (decisions 389, 393
        and 394): Arceus holding a plate is of its type, Giratina holding its Griseous Core is Origin Giratina, Ogerpon in its mask takes
        the mask’s type and Ability, Keldeo knowing Secret Sword is Resolute; the Ability shown is the one at the same place in that
        form’s list (decision 431), and taking the item away gives the form back.
      </Note>
    </Phone>
  )
}

export const Forms: StoryObj<FormedArgs> = {
  args: { pokemon: 'Alolan Vulpix', page: 'profile', width: 412 },
  argTypes: { pokemon: { control: 'select', options: Object.keys(FORMED) }, page: { control: 'inline-radio', options: ['profile', 'species'] }, width: { control: 'inline-radio', options: [320, 412, 480] } },
  render: (args) => <Formed {...args} />,
}

interface GmaxArgs {
  look: GmaxLook
  width: number
}

/** The sample with the G-Max Factor (decision 563), its mark in one look or the other. */
function Gmax({ look, width }: GmaxArgs) {
  const sample = useSample('standing')
  if (!sample) return null
  const character: CharacterDocument = { ...sample.character, gigantamaxFactor: true }
  return (
    <Phone>
      <Device width={width} height={Math.round(width * 1.5) + 40}>
        <DualScreenFrame route="sheet" depth={0}>
          <CharacterSheet {...sample} character={character} origin={ORIGIN} {...NO_WAY} gmaxLook={look} />
        </DualScreenFrame>
      </Device>
      <Note>
        New, to be approved. A character with the G-Max Factor (decision 563, from Max Soup) has a mark in the corner of its plate, Denborn’s own
        as no Pokémon game of Black and White’s kind has one. The control <code>look</code> gives the two candidates: <code>badge</code>, G-MAX in
        a condition’s badge, in the deepest red of the Dynamax clouds; <code>cloud</code>, one of the Dynamax clouds itself, at its own size. Either
        says, for a screen reader, that it Gigantamaxes and its G-Max Move.
      </Note>
    </Phone>
  )
}

export const GmaxFactor: StoryObj<GmaxArgs> = {
  name: 'The G-Max Factor',
  args: { look: 'badge', width: 412 },
  argTypes: { look: { control: 'inline-radio', options: ['badge', 'cloud'] }, width: { control: 'inline-radio', options: [320, 412, 480] } },
  render: (args) => <Gmax {...args} />,
}

/** The sheet and another page, in the app's own frame, to go between as the app does. */
function Opening({ condition, width }: Args) {
  const sample = useSample(condition)
  const [open, setOpen] = useState(false)
  if (!sample) return null
  return (
    <Phone>
      <Note>
        Opening a sheet: the Pokédex comes as it does for creation (decision 287), and once its shutters have parted the Pokémon comes up
        onto its plate, as it does when chosen in creation. The arrow at the start of the bar of tabs shuts it. With reduced motion a screen
        is replaced at once.
      </Note>
      <div className="sb-tools">
        <button type="button" onClick={() => setOpen(!open)}>
          {open ? 'Leave the sheet' : 'Open the sheet'}
        </button>
      </div>
      <Device width={width} height={Math.round(width * 1.5) + 40}>
        <DualScreenFrame route={open ? 'sheet' : 'account'} depth={open ? 1 : 0}>
          {open ? <CharacterSheet {...sample} origin={ORIGIN} {...NO_WAY} onBack={() => setOpen(false)} /> : <Account onBack={() => setOpen(true)} />}
        </DualScreenFrame>
      </Device>
    </Phone>
  )
}

export const OpeningTheSheet: StoryObj<typeof meta> = { name: 'Opening a sheet', render: (args) => <Opening {...args} /> }

/** The sheet of a character three levels past its points, and the screen PLACE opens on its profile: the points are placed here for real, on the story's copy. */
function Placing({ condition, width }: Args) {
  const sample = useSample(condition)
  const [placing, setPlacing] = useState(false)
  const [placed, setPlaced] = useState<CharacterDocument>()
  if (!sample) return null
  // The sample was made to measure codes, with more TV than its level allows: here it has none placed, and three levels to spend.
  const none = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }
  const grown = placed ?? { ...sample.character, level: 53, exp: expForLevel(53), ivs: none, evs: none }
  const numbers = sheetNumbers(grown, sample.pack)
  if (!numbers) return null
  return (
    <Phone>
      <Note>
        Placing points (decision 327): on the Profile tab, PLACE shows while points wait, and opens their screen in the same Pokédex. A tab
        for each kind of point left, in creation’s six boxes, none going under what is placed for good; the top screen shows the
        character as the points would make it. PLACE asks to confirm, NOT YET lit. Here the character has its TV and three levels’ roleplay points to place.
      </Note>
      <Device width={width} height={Math.round(width * 1.5) + 40}>
        <DualScreenFrame route={placing ? 'points' : 'sheet'} depth={placing ? 1 : 0}>
          {placing ? (
            <PointsScreen
              pack={sample.pack}
              character={grown}
              busy={false}
              onPlace={(placement) => {
                const done = withPointsPlaced(grown, placement, sample.pack)
                if (done.ok) setPlaced(done.character)
                setPlacing(false)
              }}
              onBack={() => setPlacing(false)}
            />
          ) : (
            <CharacterSheet pack={sample.pack} character={grown} numbers={numbers} origin={ORIGIN} {...NO_WAY} onPlacePoints={() => setPlacing(true)} />
          )}
        </DualScreenFrame>
      </Device>
    </Phone>
  )
}

export const PlacingPoints: StoryObj<typeof meta> = { name: 'Placing points', render: (args) => <Placing {...args} /> }

function Paper({ condition }: Args) {
  const pack = usePack()
  const language = useLanguage()
  const messages = useMessages()
  const sample = withPossiblePp({ ...sampleCharacter(pack, 50, 'Braise', 6, 12), exp: expForLevel(50) + 3200 }, pack)
  const character = inCondition(sample, condition)
  const numbers = sheetNumbers(character, pack)
  if (!numbers) return null
  return (
    <>
      <PaperSheet pack={pack} character={character} numbers={numbers} language={language} messages={messages} origin={ORIGIN} preview />
      <Note>
        The sheet on paper (decision 98), shown here as an A4 page. In the app it exists only in print: PRINT ITS SHEET on the Share tab, or
        the browser’s own print command, puts it on the page in place of the screens. Black on white; types and categories are words in
        boxes, since printers leave coloured backgrounds out. The QR code is drawn as lines, so it stays sharp.
      </Note>
    </>
  )
}

/** The printed sheet, as a page. */
export const OnPaper: StoryObj<typeof meta> = { render: (args) => <Paper {...args} /> }

function Removal({ condition }: Args) {
  const pack = usePack()
  const language = useLanguage()
  const messages = useMessages()
  const sample = withPossiblePp({ ...sampleCharacter(pack, 50, 'Braise', 6, 12), exp: expForLevel(50) + 3200 }, pack)
  const character = inCondition(sample, condition)
  const numbers = sheetNumbers(character, pack)
  if (!numbers) return null
  const handlers = { onSaveFile: () => undefined, onRemove: () => undefined, onKeep: () => undefined }
  return (
    <>
      <Phone>
        <RemoveCharacter shown={{ pack, character, numbers, language, messages }} {...handlers} />
      </Phone>
      <Phone>
        <RemoveCharacter shown={undefined} {...handlers} />
      </Phone>
      <Note>
        Before a character leaves the device (decision 110): the removal cannot be undone, so its file is offered first, and it is the
        button put forward. REMOVE and KEEP IT are the two ways out. The second phone shows the same question for an entry that cannot be
        read. The way here is the grey key of the sheet’s Share tab (decision 111).
      </Note>
    </>
  )
}

/** The question asked before a character is removed from the device. */
export const Removing: StoryObj<typeof meta> = { render: (args) => <Removal {...args} /> }

const PROBLEMS: SheetProblem[] = ['missing', 'unreadable', 'newer', 'rulesUnknown', 'invalid']

/** In the sheet's place when there is none to show: each reason, one under the other. */
export const NoSheet: StoryObj<typeof meta> = {
  render: () => (
    <>
      {PROBLEMS.map((problem) => (
        <Phone key={problem}>
          <SheetUnavailable problem={problem} onBack={() => undefined} {...(problem === 'missing' ? {} : { onSaveFile: () => undefined, onRemove: () => undefined })} />
        </Phone>
      ))}
      <Note>
        A kept character goes through the same checks as one from outside before its sheet is drawn. When it does not pass, or cannot be
        read, the page says why, and what is kept can still leave as a file.
      </Note>
    </>
  ),
}
