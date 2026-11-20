import { evolutionOffers } from '../../domain/evolution'
import { type MatchupStep, matchupsOf } from '../../domain/matchups'
import { PokemonIconAt, TypeLabel } from '../../ui'
import type { SheetView } from './shown'

/** How a multiplier is written beside its types, and the key of what it says out loud. */
const STEPS: Readonly<Record<MatchupStep, { shown: string; said: 'x4' | 'x2' | 'half' | 'quarter' | 'none' }>> = {
  4: { shown: '×4', said: 'x4' },
  2: { shown: '×2', said: 'x2' },
  0.5: { shown: '×½', said: 'half' },
  0.25: { shown: '×¼', said: 'quarter' },
  0: { shown: '×0', said: 'none' },
}

/**
 * Its types against the others, and what it evolves into (the sheet's fourth
 * tab). The matchups are by its types alone, as the tab says; each evolution
 * says how it happens and whether it can now, as the evolution screen does.
 */
export function SpeciesTab({ pack, character, language, messages }: SheetView) {
  const text = messages.sheet
  const evolve = messages.progress.evolve
  const species = pack.species[character.species]
  if (!species) return null
  const matchups = matchupsOf(species.types, pack.types)
  const offers = evolutionOffers(character, pack)
  const itemName = (id: string | undefined): string => (id === undefined ? '' : (pack.items[id]?.name[language] ?? id))
  return (
    <div className="dn-sheet-species">
      <h3 className="dn-sheet-title">
        {text.matchups} <small>{text.matchupsHint}</small>
      </h3>
      <dl className="dn-sheet-matchups">
        {matchups.map(({ multiplier, types }) => (
          <div key={multiplier} className="dn-sheet-matchup">
            <dt>
              <span aria-hidden="true">{STEPS[multiplier].shown}</span>
              <span className="dn-visually-hidden">{text.takes[STEPS[multiplier].said]}</span>
            </dt>
            <dd>
              {types.map((type) => (
                <TypeLabel key={type} type={type} text={pack.types[type]?.name[language] ?? type} />
              ))}
            </dd>
          </div>
        ))}
      </dl>
      <h3 className="dn-sheet-title">{text.evolution}</h3>
      {offers.length === 0 ? (
        <p className="dn-sheet-note">{evolve.none(species.name[language])}</p>
      ) : (
        <ul className="dn-sheet-evolutions">
          {offers.map((offer) => {
            const into = pack.species[offer.to]
            const how = offer.method === 'level' ? evolve.byLevel(offer.level ?? 1) : evolve.byItem(itemName(offer.item))
            return (
              <li key={offer.to} className="dn-sheet-evolution">
                {into && <PokemonIconAt num={into.num} scale={0.75} />}
                <span className="dn-sheet-evolution__name">{into?.name[language] ?? offer.to}</span>
                <span className={`dn-sheet-evolution__how${offer.missing ? '' : ' dn-sheet-evolution__how--ready'}`}>{offer.missing ? how : `${how} · ${evolve.ready}`}</span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
