import { useState } from 'react'
import type { DataPack } from '../../data/types'
import type { Language } from '../../i18n'
import type { Messages } from '../../i18n/en'
import { type OfferedPack, packsOffered } from '../../domain/item-packs'
import type { ItemStack } from '../../shared/schema/common'
import type { CampaignRules } from '../../shared/schema/rules'
import { ItemIconImage, RoleBadge, ScrollingText } from '../../ui'
import { type About, DexIcon, DexKey, DexLamp, DexPage, FilterWheel, Tray, Wheel, type WheelSize } from '../../ui/dex'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import type { StepChrome } from './Creation'
import { type CreationDraft, type DraftChoice, roleInPlace, startingBag } from './draft'

export interface ItemsStepProps {
  pack: DataPack
  language: Language
  messages: Messages
  chrome: StepChrome
  rules: CampaignRules
  draft: CreationDraft
  onChoose: (choice: DraftChoice) => void
}

/** The Pokémon's wheel, to the pixel: the same drum in the same place, on the right (decisions 297 and 308). */
const PACKS: WheelSize = { height: 142, row: 26 }
/** How many of a pack's items show beside the wheel before the rest is a count. */
const SHOWN = 8

/** A pack's name: its role's. */
export function packName(offered: OfferedPack, messages: Messages): string {
  return messages.roles[offered.role].name
}

/**
 * What the character starts with (decisions 294 and 578): the packs of the
 * campaign's roles on a wheel on the right, as every wheel of creation is
 * (decision 308), and beside it what the one in the middle gives, the
 * campaign's objects among it. The wheel opens on the pack chosen, else on
 * the pack of the role whose moves are in place (decision 310). INSPECT says
 * what each item does, and is where one of them is given to the Pokémon to
 * hold (decision 580); SELECT takes the pack, with the item its role suggests
 * held. Where the campaign has no role on there is no pack to take: the
 * campaign's objects are what it starts with.
 */
export function ItemsStep({ pack, language, messages, chrome, rules, draft, onChoose }: ItemsStepProps) {
  const text = messages.creation
  const words = text.dex.items
  const still = usePrefersReducedMotion()
  const packs = packsOffered(rules).map((offered) => ({ ...offered, name: packName(offered, messages) }))
  const [looked, setLooked] = useState<string | undefined>(() => {
    const role = roleInPlace(draft, { pack, rules })
    return draft.pack ?? (role === undefined ? undefined : `role:${role}`)
  })
  const [inspecting, setInspecting] = useState(false)
  const at = packs.find((one) => one.id === looked) ?? packs[0]
  // With no pack to take, what the campaign gives is the character's as it is.
  const isChosen = at === undefined ? packs.length === 0 : draft.pack === at.id
  // The item held: the one chosen once the pack is taken; before that, the one the pack comes with (decision 319).
  const heldId = isChosen ? draft.heldItem : at?.held
  const held = heldId === undefined ? undefined : pack.items[heldId]
  const received = at?.items ?? rules.items

  const named = (stacks: readonly ItemStack[]) => stacks.flatMap((stack) => (pack.items[stack.item] ? [{ id: stack.item, name: pack.items[stack.item]?.name[language] ?? stack.item, quantity: stack.quantity }] : []))
  // Everything it would receive, for INSPECT; beside the wheel, what goes in the Bag: all of it without the item held.
  const contents = named(received)
  const bag = named(startingBag(received, heldId))
  const isHeld = (id: string): boolean => heldId === id

  /** The item in the middle is given to hold, or put back: holding one of a pack takes the pack. */
  const hold = (id: string): void => {
    if (at && !isChosen) onChoose({ choose: 'pack', pack: at.id })
    onChoose({ choose: 'held', item: isHeld(id) ? undefined : id })
  }
  const aboutItem = (id: string): About | undefined => {
    const data = pack.items[id]
    if (!data) return undefined
    const said = isHeld(id) ? words.holding : data.holdable ? undefined : words.cannotHold
    return { lead: said && <p className="dn-dex-move-about__facts">{said}</p>, text: data.description[language] }
  }

  return (
    <>
      <DexPage
        title={text.items.title}
        steps={chrome.steps}
        covered={inspecting}
        foot={
          <>
            <DexKey disabled={contents.length === 0} onClick={() => setInspecting(true)}>
              {words.inspect}
            </DexKey>
            {/* Between INSPECT and NEXT: a plain key (decision 303). */}
            <DexKey shape="square" on={isChosen} disabled={!at} onClick={() => at && onChoose({ choose: 'pack', pack: at.id })}>
              {words.select}
            </DexKey>
            {chrome.next}
          </>
        }
      >
        <div className="dn-dex-packs">
          <Wheel
            label={words.list}
            items={packs}
            centred={at?.id}
            onCentre={setLooked}
            onPick={(id) => {
              const picked = packs.find((one) => one.id === id)
              if (picked) onChoose({ choose: 'pack', pack: picked.id })
            }}
            size={PACKS}
            empty={text.items.nothing}
            row={(one, lit) => (
              <span className={`dn-dex-bar dn-dex-row${lit ? ' dn-dex-bar--lit' : ''}`}>
                <DexLamp on={one.id === draft.pack} />
                <RoleBadge role={one.role} />
                {/* A name too long for its row goes by, on the row in the middle. */}
                <span className="dn-dex-bar__name">{lit ? <ScrollingText text={one.name} still={still} /> : one.name}</span>
              </span>
            )}
          />
        </div>
        <div className="dn-dex-pack" aria-live="polite">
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

      <Tray open={inspecting} title={at?.name ?? text.items.title} closeLabel={text.dex.close} onClose={() => setInspecting(false)}>
        {inspecting && (
          <FilterWheel
            label={at?.name ?? text.items.title}
            none={text.items.nothing}
            options={contents}
            start={heldId}
            isKept={isHeld}
            about={aboutItem}
            still={still}
            row={(stack, lit) => {
              const data = pack.items[stack.id]
              return (
                <span className={`dn-dex-bar dn-dex-row${lit ? ' dn-dex-bar--lit' : ''}`}>
                  <DexIcon>{data && <ItemIconImage icon={data.icon} scale={0.75} />}</DexIcon>
                  <DexLamp on={isHeld(stack.id)} />
                  <span className="dn-dex-bar__name">{stack.name}</span>
                  <span className="dn-dex-bar__end">×{stack.quantity}</span>
                </span>
              )
            }}
            keys={(id) => (
              <>
                <DexKey shape="square" on={(id !== undefined && isHeld(id)) || undefined} disabled={id === undefined || !pack.items[id]?.holdable} onClick={() => id !== undefined && hold(id)}>
                  {id !== undefined && isHeld(id) ? words.putBack : words.hold}
                </DexKey>
                <DexKey shape="go" onClick={() => setInspecting(false)}>
                  {text.dex.ok}
                </DexKey>
              </>
            )}
          />
        )}
      </Tray>
    </>
  )
}
