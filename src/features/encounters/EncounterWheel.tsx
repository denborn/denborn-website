import type { ReactNode } from 'react'
import { DEFAULT_HOUR } from '../../data/battle-scene'
import type { DataPack } from '../../data/types'
import { pokemonNow } from '../../domain/pokemon-now'
import { useMessages } from '../../i18n'
import { placeOf } from '../../scene3d/layout'
import type { Encounter } from '../../shared/schema/encounter'
import { PokemonIcon, ScrollingText } from '../../ui'
import { FreshRow, PAGE_WHEEL, Wheel } from '../../ui/dex'
import './encounters.css'

/** The row that makes a new encounter: no encounter has an empty id. */
export const FRESH_ENCOUNTER = ''

export interface EncounterWheelProps {
  pack: DataPack
  encounters: readonly Encounter[]
  /** The row in the middle: an encounter's id, or `FRESH_ENCOUNTER`; the first when it is none of them. */
  looked: string | undefined
  onLook: (id: string) => void
  /** The row in the middle was pressed: an encounter's id, or nothing for the green row. */
  onPick: (id: string | undefined) => void
  /** Nothing moves by itself. */
  still: boolean
  /** What is done with the one in the middle, under what is told of it: its user's keys. */
  children?: ReactNode
}

/**
 * A campaign's encounters on a wheel (decision 581), where every wheel of the
 * Pokédex stands, with the green way to a new one last; beside it the one in
 * the middle: its name, its enemies in the order they stand, how many and of
 * which levels, where and when it is fought. The campaign's sheet and the
 * game master's session both show them so.
 */
export function EncounterWheel({ pack, encounters, looked, onLook, onPick, still, children }: EncounterWheelProps) {
  const messages = useMessages()
  const text = messages.encounters
  const rows = [...encounters.map((encounter) => ({ id: encounter.id, name: encounter.name, encounter })), { id: FRESH_ENCOUNTER, name: text.newTitle, encounter: undefined }]
  const at = rows.find((row) => row.id === looked) ?? rows[0]
  return (
    <>
      <div className="dn-encounter-wheel__wheel">
        <Wheel
          label={text.title}
          items={rows}
          centred={at?.id}
          onCentre={onLook}
          onPick={(id) => onPick(id === FRESH_ENCOUNTER ? undefined : id)}
          size={PAGE_WHEEL}
          // The row that makes a new encounter is always there: the wheel is never empty.
          empty={null}
          row={(row, lit) =>
            row.encounter ? (
              <span className={`dn-dex-bar dn-dex-row${lit ? ' dn-dex-bar--lit' : ''}`}>
                {/* A name too long for its row goes by, on the row in the middle. */}
                <span className="dn-dex-bar__name">{lit ? <ScrollingText text={row.name} still={still} /> : row.name}</span>
                <span className="dn-dex-bar__end">×{row.encounter.enemies.length}</span>
              </span>
            ) : (
              <FreshRow lit={lit} word={messages.creation.dex.campaign.fresh} name={text.newTitle} />
            )
          }
        />
      </div>
      <div className="dn-encounter-wheel__panel" aria-live="polite">
        {/* On the green row, what it makes. */}
        {at?.encounter ? <EncounterTold pack={pack} encounter={at.encounter} still={still} /> : <p className="dn-encounter-wheel__line">{text.newTitle}</p>}
        {children}
      </div>
    </>
  )
}

/** What is told of the encounter in the middle of the wheel. */
function EncounterTold({ pack, encounter, still }: { pack: DataPack; encounter: Encounter; still: boolean }) {
  const text = useMessages().encounters
  const levels = encounter.enemies.map((enemy) => enemy.level)
  const scene = encounter.scene
  const weather = scene?.weather && text.scene.weathers[scene.weather]
  return (
    <>
      <p className="dn-encounter-wheel__name">
        <ScrollingText text={encounter.name} still={still} />
      </p>
      {/* Decoration: the line under them says how many they are. */}
      <div className="dn-dex-slab dn-encounter-wheel__line-up" aria-hidden="true">
        {encounter.enemies.map((enemy) => {
          const now = pokemonNow(pack, { species: enemy.species, gender: enemy.gender, form: enemy.form })
          return now && <PokemonIcon key={enemy.id} num={now.iconCell} scale={0.75} />
        })}
      </div>
      <p className="dn-encounter-wheel__line">{text.listEntry(encounter.enemies.length, Math.min(...levels), Math.max(...levels))}</p>
      <p className="dn-encounter-wheel__line">{text.scene.value(text.scene.places[placeOf(scene?.background)], text.scene.hourText(scene?.hour ?? DEFAULT_HOUR), weather)}</p>
    </>
  )
}
