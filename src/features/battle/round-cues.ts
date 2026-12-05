/**
 * A round's sounds (decision 439): a hit as it lands, by how well it landed;
 * a Pokémon falling, its cry lowered then its fall; a stat going up or down;
 * and the cries of those who came onto the field. They are read from the
 * whole round, not a step at a time: the engine says a hit was super
 * effective before the hit itself, and a Pokémon's coming makes no step.
 *
 * A Pokémon passing for another (Illusion, decision 384) cries as the one it
 * passes for, so that no sound gives the disguise away.
 */
import type { SoundCue } from '../../sound/cues'
import type { PlayerFight } from '../../shared/protocol/battle'
import type { RoundScript } from './round-script'

type Played = PlayerFight['last']

export interface RoundCues {
  /** The sounds of each step that has any, by the step's place: heard as the step begins. */
  atStep: ReadonlyMap<number, readonly SoundCue[]>
  /** Who came onto the field during the round, in order, with the species each shows: their cries are the scene's to play. */
  entered: readonly { id: string; species: string }[]
}

const EFFECTIVENESS: Readonly<Record<string, 'super' | 'weak'>> = {
  superEffective: 'super',
  superEffectiveSpread: 'super',
  resisted: 'weak',
  resistedSpread: 'weak',
}
/** A stat's change as the script names it: `boost.atk.2`, `boost.spe.-1`, `boostFromItem.spa.1`, `boost.def.max`. */
const STAT_CHANGE = /^boost(?:FromItem)?\.[a-z]+\.(-?\d+|max|min)$/
/** A line that brings a Pokémon onto the field: its id, then the form it comes as ("Pikachu-Alola, L50, M"). */
const ENTERING = new Set(['switch', 'drag'])

const idOf = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]/g, '')

export function roundCues(played: Pick<Played, 'log' | 'before'>, script: RoundScript): RoundCues {
  const species = new Map(played.before.map((combatant) => [combatant.id, combatant.species]))
  const disguises = new Map(played.before.flatMap((combatant): [string, string][] => (combatant.disguisedAs ? [[combatant.id, combatant.disguisedAs]] : [])))

  const entered: { id: string; species: string }[] = []
  for (const text of played.log) {
    const [, kind = '', id = '', details = ''] = text.split('|')
    if (!ENTERING.has(kind) || !id) continue
    const looksLike = disguises.get(id)
    const shown = (looksLike && species.get(looksLike)) || species.get(id) || idOf(details.split(',')[0] ?? '')
    if (shown) entered.push({ id, species: shown })
  }

  const atStep = new Map<number, SoundCue[]>()
  /** How the last move landed on each of its targets, told before the hit itself. */
  const landed = new Map<string, 'super' | 'weak'>()
  script.steps.forEach((step, at) => {
    const cues: SoundCue[] = []
    const said = step.said
    if (step.motion?.attack) landed.clear()
    const effect = said && EFFECTIVENESS[said.key]
    const target = said?.pokemon?.[0]
    if (effect && target) landed.set(target, effect)

    const hit = step.motion?.hit
    if (hit) {
      cues.push({ cue: 'hit', effect: landed.get(hit) ?? 'normal' })
      landed.delete(hit)
    }

    const stages = said && STAT_CHANGE.exec(said.key)?.[1]
    if (stages) cues.push({ cue: stages === 'max' || Number(stages) > 0 ? 'statUp' : 'statDown' })

    const change = step.change
    if (change?.species) species.set(change.id, change.species)
    // A fall: a foe fainting as in the games, or one of the party going down (decision 86). A death that follows going down falls no further.
    const fell = change && (change.downed === true || (change.dead === true && said?.key === 'faint'))
    if (fell) {
      const looksLike = step.masks?.[change.id]
      const shown = (looksLike && species.get(looksLike)) || species.get(change.id)
      if (shown) cues.push({ cue: 'cry', species: shown, lowered: true })
      cues.push({ cue: 'faint' })
    }

    if (cues.length > 0) atStep.set(at, cues)
  })
  return { atStep, entered }
}
