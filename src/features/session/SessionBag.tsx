import { useId, useState } from 'react'
import type { DataPack, ItemData } from '../../data/types'
import { maxHpOf } from '../../domain/character-check'
import { type ItemUse, isForOneMove, withItemUsed } from '../../domain/items'
import { pokemonNow } from '../../domain/pokemon-now'
import { sheetNumbers } from '../../domain/sheet'
import { maxPp } from '../../game-rules/pp'
import { useLanguage, useMessages } from '../../i18n'
import type { SheetChange } from '../../shared/protocol/session'
import type { CharacterDocument } from '../../shared/schema/character'
import { DualScreen, PokemonIcon, Screen } from '../../ui'
import { DexKey, DexPage, StepBar, StepperBox, Tray } from '../../ui/dex'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import { DEX } from '../creation/Creation'
import { RecapScreen } from '../creation/RecapScreen'
import { recapOfCharacter } from '../creation/recap'
import { type BagKey, bagKeys, bagOwners } from '../progress/bag-flow'
import { BagBody } from '../sheet/BagTab'
import { bagRowsOf } from '../sheet/bag-rows'
import '../sheet/sheet.css'
import './session.css'

/** What is asked over the Bag before an item is used or taken: on whom, for which move, or how many. */
type Asking =
  | { at: 'target'; item: string; from?: string | undefined }
  | { at: 'move'; item: string; target: string; from?: string | undefined }
  | { at: 'take'; item: string; from: string; quantity: number }

export interface SessionBagProps {
  pack: DataPack
  /** Everyone in the party, as their sheets stand. */
  characters: readonly CharacterDocument[]
  /** The player's own character. */
  mine: CharacterDocument
  /** Where the last request stands, said along the keys: asked, made, or why not. */
  said?: { text: string; problem: boolean } | undefined
  /** True while nothing can be asked. */
  busy: boolean
  /** Asks a change; `said` is what to say once it is made. */
  onAsk: (change: SheetChange, said: string) => void
  onBack: () => void
}

/**
 * The Bag during a session, outside a fight (decisions 6, 12, 175, 179 and
 * 364): the sheet's own Bag, in the Pokédex, standing by itself. The bar
 * across the top goes from the player's Bag to that of each teammate who is
 * downed or dead; the top screen shows whose Bag it is. Along the bottom, what
 * the item in the middle of the wheel offers: USE, HOLD or PUT AWAY in one's
 * own Bag; USE or TAKE in a fallen teammate's. Who an item is used on, which
 * move it is for and how many are taken are asked in what comes over the
 * screen. It asks; the game master's side decides.
 */
export function SessionBag({ pack, characters, mine, said, busy, onAsk, onBack }: SessionBagProps) {
  const language = useLanguage()
  const messages = useMessages()
  const text = messages.progress.bag
  const hub = messages.session.hub
  const sheet = messages.sheet
  const still = usePrefersReducedMotion()
  const own = useId()
  const tabId = (id: string): string => `${own}-tab-${id}`
  const panel = `${own}-panel`

  const owners = bagOwners(characters, mine.id)
  const [chosen, setChosen] = useState(mine.id)
  // A Bag that closed (its owner is back on its feet) gives way to the player's own.
  const owner = owners.find((character) => character.id === chosen) ?? mine
  const theirs = owner.id !== mine.id
  /** The row in the middle of the wheel, and its place there: when it is gone (held, used up, taken), the row now at that place takes it, and the wheel does not turn. */
  const [looked, setLooked] = useState<{ id: string; place: number }>()
  const [asking, setAsking] = useState<Asking>()

  /** Only a character on its feet uses items, takes them or changes what it holds. */
  const able = mine.condition.state === 'standing'
  const rows = bagRowsOf(owner, pack, language, theirs)
  const at = rows.find((row) => row.id === looked?.id) ?? rows[Math.min(looked?.place ?? 0, rows.length - 1)]
  const keys: BagKey[] = at ? bagKeys(at.item, at.held, !theirs, able) : []
  const from = theirs ? owner.id : undefined
  /** Whether the rules would have the item do something: what a target that can be chosen stands for. */
  const works = (use: Omit<ItemUse, 'user'>): boolean => withItemUsed(characters, { user: mine.id, ...use }, pack).ok

  const applyItem = (item: ItemData, source: string | undefined, target: CharacterDocument, move?: string): void => {
    const done = item.bag?.reviveAll ? text.usedForAll(mine.nickname, item.name[language]) : messages.battle.messages.bagUsed(mine.nickname, item.name[language], target.nickname)
    onAsk({ do: 'item', item: item.id, target: target.id, ...(move ? { move } : {}), ...(source ? { from: source } : {}) }, done)
    setAsking(undefined)
  }
  const take = (item: ItemData, quantity: number): void => {
    onAsk({ do: 'take', from: owner.id, item: item.id, quantity }, text.took(mine.nickname, item.name[language], quantity, owner.nickname))
    setAsking(undefined)
  }
  const press = (key: BagKey): void => {
    if (!at) return
    const { item } = at
    if (key === 'putAway') onAsk({ do: 'hold' }, text.holdsNothing(mine.nickname))
    else if (key === 'hold') onAsk({ do: 'hold', item: item.id }, text.holds(mine.nickname, item.name[language]))
    else if (key === 'take') {
      if (at.quantity === 1) take(item, 1)
      else setAsking({ at: 'take', item: item.id, from: owner.id, quantity: at.quantity })
    }
    // An item for everyone who is down asks for nobody.
    else if (item.bag?.reviveAll) applyItem(item, from, mine)
    else setAsking({ at: 'target', item: item.id, from })
  }

  const steps = (
    <StepBar
      label={hub.bag.owners}
      steps={owners.map((character) => ({
        id: character.id,
        name: character.id === mine.id ? hub.bag.yours : messages.battle.choosing.bagOf(character.nickname),
        icon: <PokemonIcon num={pokemonNow(pack, character)?.iconCell ?? 0} scale={0.75} />,
        done: false,
        open: true,
      }))}
      current={owner.id}
      onStep={(id) => {
        setChosen(id)
        setLooked(undefined)
      }}
      back={{ label: hub.back, onBack }}
      tabs={{ ids: tabId, panel }}
    />
  )
  // Along the keys: what the last request became; or that the player's Pokémon can do nothing; or whose Bag it is.
  const line = said ?? (!able ? { text: text.cannot(mine.nickname), problem: true } : theirs ? { text: text.fallen, problem: false } : undefined)
  const words: Record<BagKey, string> = { use: text.use, hold: text.hold, putAway: text.putAway, take: text.take }
  const foot = (
    <>
      <p className={`dn-dex-foot__said${line?.problem ? ' dn-dex-foot__said--problem' : ''}`} role="status">
        {line?.text ?? (theirs ? messages.battle.choosing.bagOf(owner.nickname) : hub.bag.yours)}
      </p>
      {keys.map((key) => (
        <DexKey key={key} shape={key === 'use' ? 'go' : 'key'} disabled={busy} onClick={() => press(key)}>
          {words[key]}
        </DexKey>
      ))}
    </>
  )

  const numbers = sheetNumbers(owner, pack)
  const item = asking ? pack.items[asking.item] : undefined
  const source = asking && asking.at !== 'take' ? asking.from : undefined
  const target = asking?.at === 'move' ? characters.find((other) => other.id === asking.target) : undefined
  const stock = asking?.at === 'take' ? (owner.bag.find((stack) => stack.item === asking.item)?.quantity ?? 0) : 0
  const title = !asking || !item ? '' : asking.at === 'target' ? text.onWhom(item.name[language]) : asking.at === 'move' ? text.whichMove(item.name[language], target?.nickname ?? '') : text.howMany(item.name[language])

  return (
    <DualScreen depth={owners.findIndex((character) => character.id === owner.id)}>
      <Screen key={DEX} kind="dex" label={owner.nickname}>
        {numbers && <RecapScreen pack={pack} recap={recapOfCharacter(owner, numbers, pack)} language={language} messages={messages} who={owner.id} arrive />}
      </Screen>
      <Screen key={`${own} ${owner.id}`} kind="dex" label={text.title(owner.nickname)}>
        <DexPage title={text.title(owner.nickname)} steps={steps} foot={foot} covered={asking !== undefined} panel={{ id: panel, tab: tabId(owner.id) }}>
          <BagBody rows={rows} looked={at?.id} onLook={(id) => setLooked({ id, place: Math.max(0, rows.findIndex((row) => row.id === id)) })} money={owner.money} language={language} messages={messages} still={still} />
        </DexPage>
        <Tray
          open={asking !== undefined && item !== undefined}
          title={title}
          closeLabel={messages.creation.dex.close}
          onClose={() => setAsking(undefined)}
          foot={
            asking?.at === 'take' && item ? (
              <span className="dn-dex-foot__end">
                <DexKey shape="go" disabled={busy} onClick={() => take(item, Math.min(asking.quantity, stock))}>
                  {text.takeThem(Math.min(asking.quantity, stock))}
                </DexKey>
              </span>
            ) : undefined
          }
        >
          {asking?.at === 'target' && item && (
            <div className="dn-bag-list" role="group" aria-label={hub.bag.onWhom}>
              {characters.map((other, place) => {
                const forMove = isForOneMove(item)
                const can = forMove ? other.moves.some((slot) => works({ item: item.id, from: source, target: other.id, move: slot.id })) : works({ item: item.id, from: source, target: other.id })
                const state = other.condition.state
                const stands = state === 'dead' ? text.isDead : state === 'downed' ? text.isDown : text.hp(other.hp, maxHpOf(other, pack) ?? other.hp)
                return (
                  <button
                    key={other.id}
                    type="button"
                    className="dn-dex-bar"
                    data-tray-first={place === 0 ? '' : undefined}
                    disabled={busy || !can}
                    onClick={() => (forMove ? setAsking({ at: 'move', item: item.id, target: other.id, from: source }) : applyItem(item, source, other))}
                  >
                    <span className="dn-dex-bar__name">
                      {other.nickname}
                      {other.id === mine.id && ` (${messages.session.join.you})`}
                    </span>
                    <span className="dn-dex-bar__end">{stands}</span>
                  </button>
                )
              })}
            </div>
          )}
          {asking?.at === 'move' && item && target && (
            <div className="dn-bag-list" role="group" aria-label={hub.bag.whichMove}>
              {target.moves.map((slot, place) => {
                const move = pack.moves[slot.id]
                if (!move) return null
                return (
                  <button
                    key={slot.id}
                    type="button"
                    className="dn-dex-bar"
                    data-tray-first={place === 0 ? '' : undefined}
                    disabled={busy || !works({ item: item.id, from: source, target: target.id, move: slot.id })}
                    onClick={() => applyItem(item, source, target, slot.id)}
                  >
                    <span className="dn-dex-bar__name">{move.name[language]}</span>
                    <span className="dn-dex-bar__end">{sheet.pp(slot.pp, maxPp(move.pp, slot.ppUps, move.fixedPp))}</span>
                  </button>
                )
              })}
            </div>
          )}
          {asking?.at === 'take' && item && (
            <div className="dn-bag-count">
              <StepperBox
                short={`×${Math.min(asking.quantity, stock)}`}
                name={item.name[language]}
                value={Math.min(asking.quantity, stock)}
                min={1}
                max={Math.max(1, stock)}
                onChange={(value) => setAsking({ ...asking, quantity: Math.min(stock, Math.max(1, value)) })}
                raiseLabel={messages.campaigns.oneMore(item.name[language])}
                lowerLabel={messages.campaigns.fewer(item.name[language])}
              />
            </div>
          )}
        </Tray>
      </Screen>
    </DualScreen>
  )
}
