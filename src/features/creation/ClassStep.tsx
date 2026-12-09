import { useState } from 'react'
import type { DataPack } from '../../data/types'
import { startingItems, suggestedHeld } from '../../domain/starting-items'
import { type ClassId, marksHeld } from '../../game-rules/classes'
import type { Language } from '../../i18n'
import type { Messages } from '../../i18n/en'
import type { ItemStack } from '../../shared/schema/common'
import type { CampaignRules } from '../../shared/schema/rules'
import { ClassBadge, ItemIconImage, ScrollingText } from '../../ui'
import { type About, DexIcon, DexKey, DexLamp, DexPage, FilterWheel, Tray, Wheel, type WheelSize } from '../../ui/dex'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import { classMoves } from '../../domain/open-moves'
import { classWords, conditionOf, featureLines, markNames } from '../classes/class-text'
import type { StepChrome } from './Creation'
import { MoveFacts } from './MovePicker'
import { type CreationDraft, type DraftChoice, classesOffered, draftPokemon, startingBag } from './draft'

export interface ClassStepProps {
  pack: DataPack
  language: Language
  messages: Messages
  chrome: StepChrome
  rules: CampaignRules
  draft: CreationDraft
  onChoose: (choice: DraftChoice) => void
}

/** The Pokémon's wheel, to the pixel: the same drum in the same place, on the right (decisions 297 and 308). */
const CLASSES_WHEEL: WheelSize = { height: 142, row: 26 }
/** How many of the items it would start with show beside the wheel before the rest is a count. */
const SHOWN = 7

/**
 * A line of a class's page, behind INSPECT: a feature it brings, a move it opens, or an item it gives. Each kind has
 * ids of its own, so that a move and an item of one name are two lines.
 */
type Line = { id: string; name: string } & ({ kind: 'feature'; level: number; about: string } | { kind: 'move'; move: string } | { kind: 'item'; item: string; quantity: number })

/**
 * The Pokémon's class (decisions 610, 621 and 662): the classes the campaign
 * has on, on a wheel on the right as every wheel of creation is (decision
 * 308), one its Pokémon does not unlock dimmed and told what it lacks. Beside
 * the wheel, what the class in the middle would have it start with, the
 * campaign's objects among it. SELECT takes the class, with the item it
 * suggests held. INSPECT is the class's page: the features it brings, each
 * with its level, the moves it opens, and its items, where one of them is
 * given to the Pokémon to hold (decision 580). The "i" says what classes are
 * (decisions 318 and 662). Where the campaign has no class on there is none
 * to take: the campaign's objects are what it starts with.
 */
export function ClassStep({ pack, language, messages, chrome, rules, draft, onChoose }: ClassStepProps) {
  const text = messages.creation
  const words = text.dex.items
  const own = classWords(language)
  const still = usePrefersReducedMotion()
  const pokemon = draftPokemon(draft, pack)
  const open = classesOffered(draft, { pack, rules })
  const classes = rules.classes.map((id) => ({ id, name: own.names[id], open: open.includes(id) }))
  // The wheel opens on the class taken, else on the first one open to the Pokémon.
  const [looked, setLooked] = useState<string | undefined>(() => draft.class ?? open[0])
  const [over, setOver] = useState<'page' | 'about'>()
  const inspecting = over === 'page'
  const at = classes.find((one) => one.id === looked) ?? classes[0]
  // With no class to take, what the campaign gives is the character's as it is.
  const isChosen = at === undefined ? classes.length === 0 : draft.class === at.id
  // The item held: the one chosen once the class is taken; before that, the one the class comes with (decision 319).
  const heldId = isChosen ? draft.heldItem : suggestedHeld(at?.id)
  const held = heldId === undefined ? undefined : pack.items[heldId]
  const received = startingItems(rules, at?.id)

  const named = (stacks: readonly ItemStack[]) => stacks.flatMap((stack) => (pack.items[stack.item] ? [{ id: stack.item, name: pack.items[stack.item]?.name[language] ?? stack.item, quantity: stack.quantity }] : []))
  // Beside the wheel, what goes in the Bag: everything it would receive without the item held.
  const bag = named(startingBag(received, heldId))
  const isHeld = (id: string): boolean => heldId === id
  // The class's page, for INSPECT: its features by their level, the moves it opens, then everything it would receive.
  const lines: Line[] = [
    ...(at ? featureLines(at.id, language).map((feature): Line => ({ id: `feature:${feature.id}`, kind: 'feature', name: feature.name, level: feature.level, about: feature.about })) : []),
    ...classMoves(at?.id).flatMap((move): Line[] => {
      const data = pack.moves[move]
      return data ? [{ id: `move:${move}`, kind: 'move', name: data.name[language], move }] : []
    }),
    ...named(received).map((stack): Line => ({ id: `item:${stack.id}`, kind: 'item', name: stack.name, item: stack.id, quantity: stack.quantity })),
  ]
  const lineOf = (id: string | undefined): Line | undefined => lines.find((line) => line.id === id)
  // A class the Pokémon does not unlock can be looked at, never taken, nor its items held.
  const takes = at === undefined ? classes.length === 0 : at.open
  const take = (id: ClassId): void => onChoose({ choose: 'class', class: id })

  /** What opens the class in the middle for this Pokémon, or what the Pokémon lacks for it. */
  const standing = (): string => {
    if (!at || !pokemon) return own.step.none
    const condition = conditionOf(at.id, pack, language)
    if (condition === undefined) return own.step.forAll
    return at.open ? own.step.openedBy(markNames(marksHeld(pokemon, at.id), pack, language).join(', ')) : own.step.lacks(condition)
  }

  /** The item in the middle is given to hold, or put back: holding one of a class's takes the class. */
  const hold = (id: string): void => {
    if (at && !isChosen) take(at.id)
    onChoose({ choose: 'held', item: isHeld(id) ? undefined : id })
  }
  const aboutLine = (id: string): About | undefined => {
    const line = lineOf(id)
    if (line?.kind === 'feature') return { lead: <p className="dn-dex-move-about__facts">{own.step.feature(line.level, line.name)}</p>, text: line.about }
    if (line?.kind === 'move') return { lead: <MoveFacts pack={pack} language={language} messages={messages} id={line.move} />, text: pack.moves[line.move]?.description[language] ?? '' }
    const data = line && pack.items[line.item]
    if (!line || !data) return undefined
    const said = isHeld(line.item) ? words.holding : data.holdable ? undefined : words.cannotHold
    return { lead: said && <p className="dn-dex-move-about__facts">{said}</p>, text: data.description[language] }
  }
  /** The item of a line, when it is one the Pokémon may be given to hold now. */
  const holdable = (id: string | undefined): string | undefined => {
    const line = lineOf(id)
    return line?.kind === 'item' && takes && pack.items[line.item]?.holdable ? line.item : undefined
  }
  return (
    <>
      <DexPage
        title={own.step.title}
        steps={chrome.steps}
        covered={over !== undefined}
        foot={
          <>
            <DexKey shape="square" aria-label={own.step.aboutLabel} onClick={() => setOver('about')}>
              {text.dex.aboutKey}
            </DexKey>
            <DexKey shape="square" disabled={lines.length === 0} onClick={() => setOver('page')}>
              {words.inspect}
            </DexKey>
            {/* Between INSPECT and NEXT: a plain key (decision 303). */}
            <DexKey shape="square" on={isChosen} disabled={!at?.open} onClick={() => at?.open && take(at.id)}>
              {words.select}
            </DexKey>
            {chrome.next}
          </>
        }
      >
        <div className="dn-dex-packs">
          <Wheel
            label={own.step.list}
            items={classes}
            centred={at?.id}
            onCentre={setLooked}
            onPick={(id) => {
              const picked = classes.find((one) => one.id === id)
              if (picked?.open) take(picked.id)
            }}
            size={CLASSES_WHEEL}
            empty={own.step.none}
            row={(one, lit) => (
              <span className={`dn-dex-bar dn-dex-row${lit ? ' dn-dex-bar--lit' : ''}${one.open ? '' : ' dn-dex-bar--closed'}`}>
                <DexLamp on={one.id === draft.class} />
                <ClassBadge class={one.id} />
                {/* A name too long for its row goes by, on the row in the middle. */}
                <span className="dn-dex-bar__name">{lit ? <ScrollingText text={one.name} still={still} /> : one.name}</span>
              </span>
            )}
          />
        </div>
        <div className="dn-dex-pack dn-dex-pack--class" aria-live="polite">
          <p className={`dn-dex-pack__class${at && !at.open ? ' dn-dex-pack__class--closed' : ''}`}>
            <ScrollingText text={standing()} still={still} />
          </p>
          <p className="dn-dex-pack__money">{text.review.money(rules.startingMoney)}</p>
          <ul className="dn-dex-pack__items">
            {bag.length === 0 && <li>{text.items.nothing}</li>}
            {bag.slice(0, SHOWN).map((stack) => {
              const data = pack.items[stack.id]
              return (
                <li key={stack.id}>
                  {data && <ItemIconImage icon={data.icon} scale={0.5} />}
                  <span className="dn-dex-pack__name">{stack.name}</span>
                  <span>×{stack.quantity}</span>
                </li>
              )
            })}
            {bag.length > SHOWN && <li>{words.more(bag.length - SHOWN)}</li>}
          </ul>
          <p className="dn-dex-pack__held">
            {text.items.held}: {held ? held.name[language] : text.dex.none}
          </p>
        </div>
      </DexPage>

      <Tray open={inspecting} title={at?.name ?? own.step.title} closeLabel={text.dex.close} onClose={() => setOver(undefined)}>
        {inspecting && (
          <FilterWheel
            label={at?.name ?? own.step.title}
            none={text.items.nothing}
            options={lines}
            start={undefined}
            isKept={(id) => {
              const line = lineOf(id)
              return line?.kind === 'item' && isHeld(line.item)
            }}
            about={aboutLine}
            still={still}
            row={(line, lit) => {
              const data = line.kind === 'item' ? pack.items[line.item] : undefined
              return (
                <span className={`dn-dex-bar dn-dex-row${lit ? ' dn-dex-bar--lit' : ''}`}>
                  {/* A feature and a move are the class's own: its mark stands where an item has its icon. */}
                  <DexIcon>{line.kind === 'item' ? data && <ItemIconImage icon={data.icon} scale={0.75} /> : at && <ClassBadge class={at.id} />}</DexIcon>
                  {line.kind === 'item' && <DexLamp on={isHeld(line.item)} />}
                  <span className="dn-dex-bar__name">{line.name}</span>
                  <span className="dn-dex-bar__end">{line.kind === 'item' ? `×${line.quantity}` : line.kind === 'feature' ? `${messages.battle.level} ${line.level}` : ''}</span>
                </span>
              )
            }}
            keys={(id) => {
              const item = holdable(id)
              const held = item !== undefined && isHeld(item)
              return (
                <>
                  <DexKey shape="square" on={held || undefined} disabled={item === undefined} onClick={() => item !== undefined && hold(item)}>
                    {held ? words.putBack : words.hold}
                  </DexKey>
                  <DexKey shape="go" onClick={() => setOver(undefined)}>
                    {text.dex.ok}
                  </DexKey>
                </>
              )
            }}
          />
        )}
      </Tray>

      <Tray open={over === 'about'} title={own.plural} closeLabel={text.dex.close} onClose={() => setOver(undefined)}>
        {own.step.about.map((paragraph) => (
          <p key={paragraph} className="dn-tray__text">
            {paragraph}
          </p>
        ))}
      </Tray>
    </>
  )
}
