import { useState } from 'react'
import type { DataPack } from '../../data/types'
import { pokemonNow } from '../../domain/pokemon-now'
import { sheetNumbers } from '../../domain/sheet'
import { useLanguage, useMessages } from '../../i18n'
import type { Party } from '../../shared/protocol/session'
import { DualScreen, PokemonIcon, Screen, ScrollingText } from '../../ui'
import { DexIcon, DexKey, DexLamp, DexPage, StepBar, Wheel } from '../../ui/dex'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import { DEX } from '../creation/Creation'
import { RecapScreen } from '../creation/RecapScreen'
import { recapOfCharacter } from '../creation/recap'
import { SHEET_WHEEL } from '../sheet/BagTab'
import '../sheet/sheet.css'
import { byName } from './team'

export interface TeamScreenProps {
  pack: DataPack
  /** The party as the game master's side last told it. */
  party: Party
  /** The one its wheel opens on: the one it was left on for a sheet (decision 370); the reader's own when none is said. */
  looked?: string | undefined
  /** The one in the middle of the wheel changed. */
  onLook?: ((id: string) => void) | undefined
  /** Opens the sheet of one of them. */
  onOpen: (id: string) => void
  onBack: () => void
}

/**
 * A session's party (decision 367), in the Pokédex: on the bottom screen a
 * wheel of every character in the session, in the order of their names, the
 * reader's own with its lamp lit; on the top screen the one the wheel rests
 * on, as its sheet's top screen shows it. SHEET opens the sheet of the one in
 * the middle, and back from that sheet the wheel is where it was left
 * (decision 370). It shows; it changes nothing.
 */
export function TeamScreen({ pack, party, looked: opening, onLook, onOpen, onBack }: TeamScreenProps) {
  const language = useLanguage()
  const messages = useMessages()
  const text = messages.session.hub
  const host = messages.session.host
  const still = usePrefersReducedMotion()
  const members = byName(party.members, language)
  /** The one in the middle of the wheel: what SHEET opens. The one it rests on: who the top screen shows. */
  const [looked, setLooked] = useState(opening ?? party.you)
  const [rested, setRested] = useState(opening ?? party.you)
  const look = (id: string): void => {
    setLooked(id)
    onLook?.(id)
  }
  const at = members.find((member) => member.character.id === looked) ?? members[0]
  const shown = members.find((member) => member.character.id === rested) ?? at
  const numbers = shown && sheetNumbers(shown.character, pack)

  const rows = members.map(({ character, present }) => ({
    id: character.id,
    name: character.nickname,
    num: pokemonNow(pack, character)?.iconCell ?? 0,
    level: character.level,
    // Its Pokémon as it is: in its form ("Alolan Raichu").
    species: pokemonNow(pack, character)?.name[language] ?? character.species,
    yours: character.id === party.you,
    state: character.condition.state,
    present,
  }))
  const row = rows.find((one) => one.id === at?.character.id)
  // Along the bottom: who the one in the middle is, whether it is there, and how it stands when it does not.
  const said = row && [host.who(row.species, row.level), row.present ? host.here : host.away, ...(row.state === 'dead' ? [messages.sheet.dead] : row.state === 'downed' ? [text.team.down] : [])].join(' · ')

  return (
    <DualScreen>
      <Screen key={DEX} kind="dex" label={shown?.character.nickname ?? text.team.title}>
        {shown && numbers && <RecapScreen pack={pack} recap={recapOfCharacter(shown.character, numbers, pack)} language={language} messages={messages} who={shown.character.id} arrive />}
      </Screen>
      <Screen kind="dex" label={text.team.title}>
        <DexPage
          title={text.team.title}
          steps={<StepBar label={text.team.title} steps={[]} current="" onStep={() => undefined} back={{ label: text.back, onBack }} />}
          foot={
            <>
              <p className="dn-dex-foot__said" role="status">
                {said}
              </p>
              {at && (
                <DexKey shape="go" onClick={() => onOpen(at.character.id)}>
                  {messages.characters.sheet}
                </DexKey>
              )}
            </>
          }
        >
          <div className="dn-team-wheel">
            <Wheel
              label={text.team.list}
              items={rows}
              centred={row?.id}
              onCentre={look}
              onRest={setRested}
              onPick={onOpen}
              size={SHEET_WHEEL}
              empty=""
              row={(one, lit) => (
                <span className={`dn-dex-bar dn-dex-row${lit ? ' dn-dex-bar--lit' : ''}`}>
                  <DexIcon>
                    <PokemonIcon num={one.num} scale={0.75} />
                  </DexIcon>
                  {/* Lit for the reader's own: said in words too, for whoever does not see it. */}
                  <DexLamp on={one.yours} />
                  <span className="dn-dex-bar__name">{lit ? <ScrollingText text={one.name} still={still} /> : one.name}</span>
                  {one.yours && <span className="dn-visually-hidden">({messages.session.join.you})</span>}
                  <span className="dn-dex-bar__end">{`${messages.battle.level} ${one.level}`}</span>
                </span>
              )}
            />
          </div>
        </DexPage>
      </Screen>
    </DualScreen>
  )
}
