import type { EvolutionNeed } from '../../data/types'
import { type EvolutionOffer, evolutionOffers, evolvedInto, hpLost, intoOf, usesOf } from '../../domain/evolution'
import { type MatchupStep, matchupsOf } from '../../domain/matchups'
import { pokemonNow } from '../../domain/pokemon-now'
import { speciesEntry } from '../../domain/species-entry'
import { PokemonIconAt, ScrollingText, TypeLabel } from '../../ui'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import type { SheetView } from './shown'

/** How a multiplier is written beside its types, and the key of what it says out loud. */
const STEPS: Readonly<Record<MatchupStep, { shown: string; said: 'x4' | 'x2' | 'half' | 'quarter' | 'none' }>> = {
  4: { shown: '×4', said: 'x4' },
  2: { shown: '×2', said: 'x2' },
  0.5: { shown: '×½', said: 'half' },
  0.25: { shown: '×¼', said: 'quarter' },
  0: { shown: '×0', said: 'none' },
}

/** From how many evolutions their lines are drawn closer together, and closer still: nothing of the Pokédex scrolls (decision 296), and Eevee has eight. */
const DENSE_FROM = 5
const DENSER_FROM = 8

/**
 * Its types against the others, and what it evolves into (the sheet's fourth
 * tab). The matchups are by its types alone, as the tab says; each evolution
 * says everything it asks for and whether it can happen now, as the evolution
 * screen does. What it asks for goes by on its own when it is too long for
 * its line.
 */
export function SpeciesTab({ pack, character, language, messages }: SheetView) {
  const still = usePrefersReducedMotion()
  const text = messages.sheet
  const evolve = messages.progress.evolve
  const species = pokemonNow(pack, character)
  if (!species) return null
  const matchups = matchupsOf(species.types, pack.types)
  const offers = evolutionOffers(character, pack)
  const itemName = (item: string): string => pack.items[item]?.name[language] ?? item
  // A type is named by the game data's types, which go by lower-case id (`fairy`), as the matchups do.
  const typeName = (type: string): string => pack.types[type.toLowerCase()]?.name[language] ?? type
  // What one need of an evolution asks for, in the sheet's words.
  const asked = (need: EvolutionNeed): string => {
    switch (need.need) {
      case 'level':
        return evolve.byLevel(need.level)
      case 'item':
        return evolve.byItem(itemName(need.item))
      case 'move':
        return evolve.byMove(pack.moves[need.move]?.name[language] ?? need.move)
      case 'stats':
        return evolve.byStats[need.attack]
      case 'teammate':
        return evolve.byTeammate(speciesEntry(pack, need.species)?.name[language] ?? need.species)
      case 'moveType':
        return evolve.byMoveType(typeName(need.type))
      case 'teammateType':
        return evolve.byTeammateType(typeName(need.type))
      case 'anyItem':
        return evolve.byAnyItem(need.items.map(itemName))
      case 'money':
        return evolve.byMoney(need.amount)
      case 'moveUses':
        return evolve.byMoveUses(pack.moves[need.move]?.name[language] ?? need.move, usesOf(character, need.move), need.uses)
      case 'ability':
        return evolve.byAbility(pack.abilities[need.ability]?.name[language] ?? need.ability, need.has)
      case 'nature':
        return evolve.byNature(need.natures.map((nature) => pack.natures[nature]?.name[language] ?? nature))
      case 'fightCrits':
        return evolve.byFightCrits(character.critsInOneFight ?? 0, need.crits)
      case 'hpLost':
        return evolve.byHpLost(hpLost(character, pack), need.hp)
      case 'recoilTaken':
        return evolve.byRecoilTaken(character.recoilTaken ?? 0, need.hp)
    }
  }
  // Evolutions alike into one species are one line, the player picking the form at EVOLVE (decisions 392, 426 and 427): Spewpa's
  // into Vivillon's patterns, Pikachu's into either Raichu. A line says how many forms there are to pick from.
  const groups = new Map<string, EvolutionOffer[]>()
  for (const offer of offers) {
    const key = `${offer.to} ${JSON.stringify(offer.needs)}`
    groups.set(key, [...(groups.get(key) ?? []), offer])
  }
  const rows = [...groups.values()].flatMap((alike) => {
    const [first] = alike
    if (!first) return []
    const forms = new Set(alike.flatMap((offer) => [intoOf(offer), ...Object.values(offer.looks ?? {})]))
    const one = forms.size > 1 ? undefined : pokemonNow(pack, evolvedInto(first, character.gender))
    const species = speciesEntry(pack, first.to)
    return [{ key: intoOf(first), name: (one ?? species)?.name[language] ?? first.to, cell: one?.iconCell ?? species?.num, forms: forms.size, offer: first }]
  })
  return (
    <div className={`dn-sheet-species${rows.length >= DENSE_FROM ? ' dn-sheet-species--dense' : ''}${rows.length >= DENSER_FROM ? ' dn-sheet-species--denser' : ''}`}>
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
          {rows.map(({ key, name, cell, forms, offer }) => {
            const ready = offer.missing.length === 0
            const how = [...(forms > 1 ? [evolve.forms(forms)] : []), offer.needs.map(asked).join(', '), ...(ready ? [evolve.ready] : [])].filter((part) => part !== '').join(' · ')
            return (
              <li key={key} className="dn-sheet-evolution">
                {cell !== undefined && <PokemonIconAt num={cell} scale={0.75} />}
                <span className="dn-sheet-evolution__name">{name}</span>
                <span className={`dn-sheet-evolution__how${ready ? ' dn-sheet-evolution__how--ready' : ''}`}>
                  <ScrollingText text={how} still={still} />
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
