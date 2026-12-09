import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import type { CSSProperties } from 'react'
import type { DataPack, StatId } from '../../data/types'
import type { StatSpread } from '../../game-rules/stats'
import type { AttributeId } from '../../game-rules/attributes'
import type { Language } from '../../i18n'
import type { Messages } from '../../i18n/en'
import { AgonyBadge, type GmaxLook, GmaxMark, HpBar, ItemIconImage, PokemonSprite, ScrollingText, StatusBadge, TypeLabel } from '../../ui'
import { Flap, type ProfileCorner, ProfileGraph } from '../../ui/dex'
import { DURATION, EASE } from '../../ui/motion'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import { statusWords } from '../battle/status-words'
import { classWords } from '../classes/class-text'
import { AGONY_STACKS } from '../sheet/shown'
import { PROFILE_TOP, type Recap, type Vitals } from './recap'

/** The roleplay attributes in the order the owner set for their boxes (decisions 288 and 292): three of the body, three of the mind. */
export const ATTRIBUTE_ORDER: readonly AttributeId[] = ['strength', 'dexterity', 'endurance', 'intelligence', 'perception', 'charisma']

/**
 * The corners of the profile graph, clockwise from the top. The special stats
 * are on the right, where their longer names have room, and Attack and Defense
 * on the left, by the sprite (decision 302); the games' own hexagon has them
 * the other way round.
 */
const PROFILE_CORNERS: readonly StatId[] = ['hp', 'spa', 'spd', 'spe', 'def', 'atk']

/** The graph's radius, in DS pixels: what the screen leaves between the attributes and the nature. */
const PROFILE_RADIUS = 40

export interface RecapScreenProps {
  pack: DataPack
  recap: Recap
  language: Language
  messages: Messages
  /** The screen has just come: the Pokémon comes up onto its plate once the Pokédex has opened, as it does when chosen. */
  arrive?: boolean
  /**
   * Whose it is, where the screen goes from one character to another (a
   * session's party, decision 367): another one's HP is put there, not drained
   * or filled from the last one's.
   */
  who?: string | undefined
  /** The stats it has now, where the screen shows it as it would be (another form looked at, decision 436): each higher or lower one is said so. */
  before?: StatSpread | undefined
  /** How the G-Max Factor is marked on the plate (decision 563): the board shows both looks. */
  gmaxLook?: GmaxLook
}

/** How long the Pokémon of a screen that has just come waits before it comes up: the Pokédex's shutters part first. */
const ARRIVAL_DELAY = DURATION.quick * 2

/**
 * The top screen of the Pokédex (decision 288): the character as far as it is
 * made, for the whole of its creation. What is not chosen yet reads ???; what
 * is chosen comes with a move of its own, since the screen itself stays from
 * step to step and is given none by the frame.
 */
export function RecapScreen({ pack, recap, language, messages, arrive = false, who, before, gmaxLook = 'badge' }: RecapScreenProps) {
  const text = messages.creation
  const still = usePrefersReducedMotion()
  const unknown = text.dex.unknown
  const { species, profile, nature, enemy: foe } = recap
  const foes = messages.encounters.enemy
  const name = recap.nickname.trim() || species?.name[language] || unknown
  const level = `${messages.battle.level} ${recap.level ?? '?'}`
  const ability = recap.ability ? (pack.abilities[recap.ability]?.name[language] ?? recap.ability) : unknown
  const held = recap.held?.item ? pack.items[recap.held.item] : undefined
  const short = text.dex.training.short
  const { vitals } = recap
  const fallen = vitals !== undefined && vitals.condition.state !== 'standing'

  const corners: ProfileCorner[] = PROFILE_CORNERS.map((stat) => {
    const trend = nature?.plus === stat && nature.minus !== stat ? 'up' : nature?.minus === stat && nature.plus !== stat ? 'down' : undefined
    const now = before?.[stat]
    const then = profile?.stats[stat]
    const shift = now === undefined || then === undefined || now === then ? undefined : then > now ? 'up' : 'down'
    return {
      id: stat,
      short: short[stat],
      name: pack.statNames[stat][language],
      base: profile ? profile.base[stat] / PROFILE_TOP : 0,
      trained: profile ? profile.trained[stat] / PROFILE_TOP : 0,
      value: profile ? String(profile.stats[stat]) : undefined,
      trend,
      trendLabel: trend === 'up' ? text.raised : trend === 'down' ? text.lowered : undefined,
      shift,
      shiftLabel: shift === 'up' ? text.higherNow : shift === 'down' ? text.lowerNow : undefined,
    }
  })

  return (
    <MotionConfig reducedMotion="user">
      <div className="dn-recap">
        <div className="dn-recap__who">
          <p className="dn-recap__name">
            <ScrollingText text={name} still={still} />
          </p>
          <div className="dn-dex-slab dn-recap__stage">
            <AnimatePresence mode="wait" initial={arrive}>
              {species && (
                // The Pokémon comes up from the screen below, where it was chosen, and lands on its plate.
                <motion.span
                  key={`${species.id} ${recap.gender === 'F' && species.femaleSprite ? 'f' : 'm'}`}
                  className="dn-recap__sprite"
                  initial={{ y: '115%' }}
                  animate={{ y: 0, transition: { duration: DURATION.move, ease: EASE.snap, delay: arrive ? ARRIVAL_DELAY : DURATION.quick } }}
                  exit={{ y: '115%', transition: { duration: DURATION.quick, ease: EASE.in } }}
                >
                  {/* A Pokémon downed or dead stands still, as on the list of characters. */}
                  <PokemonSprite species={species} name={species.name[language]} female={recap.gender === 'F'} frozen={fallen} exact decorative />
                </motion.span>
              )}
            </AnimatePresence>
            {!species && <span className="dn-recap__unknown">{unknown}</span>}
            {/* The G-Max Factor, in the plate's corner (decision 563). */}
            {recap.gigantamax && (
              <span className="dn-recap__gmax">
                <GmaxMark look={gmaxLook} text={text.dex.recap.gmax} label={text.dex.recap.gmaxLabel(pack.moves[recap.gigantamax]?.name[language] ?? recap.gigantamax)} />
              </span>
            )}
            {/* A character made: its HP and condition on a band along the plate's foot, the Pokémon standing on it. */}
            {vitals && (
              <span className="dn-recap__vitals">
                <VitalsLine key={who} vitals={vitals} language={language} messages={messages} />
              </span>
            )}
          </div>
          <p className="dn-recap__line">
            <Flap shown={`${level} ${species?.id ?? ''}`} block>
              <ScrollingText text={`${level} · ${species?.name[language] ?? unknown}`} still={still} />
            </Flap>
          </p>
          <p className="dn-recap__types">
            <Flap shown={species?.id ?? ''} block>
              {species ? (
                species.types.map((type) => <TypeLabel key={type} type={type} text={pack.types[type.toLowerCase()]?.name[language] ?? type} />)
              ) : (
                <>
                  <span className="dn-type dn-recap__type">{unknown}</span>
                  <span className="dn-type dn-recap__type">{unknown}</span>
                </>
              )}
            </Flap>
          </p>
          <p className="dn-recap__campaign">
            <Flap shown={recap.campaign ?? ''} block>
              <span className="dn-summary__campaign dn-recap__plate">
                <ScrollingText text={recap.campaign ?? unknown} still={still} />
              </span>
            </Flap>
          </p>
        </div>

        <div className="dn-recap__facts">
          <dl className="dn-recap__rows">
            <div className="dn-recap__row">
              <dt>{text.identity.ability}</dt>
              <dd>
                <Flap shown={ability}>{ability}</Flap>
              </dd>
            </div>
            <div className="dn-recap__row">
              <dt>{text.dex.recap.item}</dt>
              <dd>
                <Flap shown={recap.held ? (recap.held.item ?? 'none') : ''} block>
                  <span className="dn-recap__held">
                    {held && <ItemIconImage icon={held.icon} scale={0.5} />}
                    <ScrollingText text={recap.held ? (held?.name[language] ?? text.dex.none) : unknown} still={still} />
                  </span>
                </Flap>
              </dd>
            </div>
            {/* An enemy has no EXP: its class is said there (decision 582). */}
            {foe ? (
              <div className="dn-recap__row">
                <dt>{classWords(language).rank.word}</dt>
                <dd>
                  <Flap shown={foe.rank}>{foes.classes[foe.rank]}</Flap>
                </dd>
              </div>
            ) : (
              <div className="dn-recap__row">
                <dt>{text.dex.recap.exp}</dt>
                <dd>
                  <Flap shown={String(recap.exp)}>{recap.exp ?? unknown}</Flap>
                </dd>
              </div>
            )}
          </dl>

          {foe ? (
            // Nor roleplay attributes: how it starts every fight and what happens to it at 0 HP, in their place.
            <dl className="dn-recap__rows dn-recap__foe">
              <div className="dn-recap__row">
                <dt>{foes.startsAs}</dt>
                <dd>
                  <Flap shown={foe.start ?? 'asItIs'}>{foes.starts[foe.start ?? 'asItIs'].name}</Flap>
                </dd>
              </div>
              <div className="dn-recap__row">
                <dt>{foes.atZero}</dt>
                <dd>
                  <Flap shown={String(foe.agony)}>{(foe.agony ? foes.agonizes : foes.faints).name}</Flap>
                </dd>
              </div>
            </dl>
          ) : (
            <dl className="dn-recap__attributes" aria-label={text.attributes.title}>
              {ATTRIBUTE_ORDER.map((attribute) => {
                const score = recap.attributes?.[attribute]
                const tone = { '--dn-recap-fill': `var(--dn-attr-${attribute})`, '--dn-recap-shade': `var(--dn-attr-${attribute}-shade)` } as CSSProperties
                return (
                  <div key={attribute} className="dn-recap__attribute" style={tone}>
                    <dt aria-label={text.attributes.names[attribute]}>{text.dex.attributes.short[attribute]}</dt>
                    {/* A number that changes hops: the same thing drawn anew, so that its move plays again. */}
                    <dd key={score ?? 'unknown'}>{score ?? '??'}</dd>
                  </div>
                )
              })}
            </dl>
          )}

          <div className="dn-recap__profile">
            <ProfileGraph label={text.dex.recap.stats} corners={corners} empty={!profile} radius={PROFILE_RADIUS} />
          </div>

          <p className="dn-recap__nature">
            <Flap shown={nature?.id ?? ''} block>
              {/* A nature that moves two stats says so in the room its name leaves: the word "nature" gives way to it. */}
              {!(nature?.plus && nature.minus && nature.plus !== nature.minus) && <span className="dn-recap__nature-name">{text.identity.nature} </span>}
              {nature ? (
                <>
                  {nature.name[language]}
                  {nature.plus && nature.minus && nature.plus !== nature.minus && (
                    <>
                      {' '}
                      <span className="dn-recap__up">
                        {short[nature.plus]}
                        <span className="dn-trend dn-trend--up" role="img" aria-label={text.raised} />
                      </span>{' '}
                      <span className="dn-recap__down">
                        {short[nature.minus]}
                        <span className="dn-trend dn-trend--down" role="img" aria-label={text.lowered} />
                      </span>
                    </>
                  )}
                </>
              ) : recap.neutral ? (
                text.review.neutral
              ) : (
                unknown
              )}
            </Flap>
          </p>
        </div>
      </div>
    </MotionConfig>
  )
}

interface VitalsLineProps {
  vitals: Vitals
  language: Language
  messages: Messages
}

/**
 * A character's HP and condition on one line, as a battle plate shows them:
 * its status, then its HP bar and figures; downed, its Agony stacks in the
 * bar's place (decision 266); dead, DEAD.
 */
function VitalsLine({ vitals, language, messages }: VitalsLineProps) {
  const battle = messages.battle
  const { condition, status } = vitals
  if (condition.state === 'dead') return <span className="dn-status dn-recap__dead">{messages.sheet.dead}</span>
  return (
    <span className="dn-recap__hp">
      {status && <StatusBadge status={status} text={statusWords(status, messages, language).badge} label={statusWords(status, messages, language).name} />}
      {condition.state === 'downed' ? (
        <AgonyBadge stacks={condition.stacks} text={battle.agony} label={battle.agonyLabel(condition.stacks, AGONY_STACKS)} />
      ) : (
        <HpBar current={vitals.hp} max={vitals.maxHp} label={battle.hpLabel(vitals.hp, vitals.maxHp)} />
      )}
      {/* The bar and the badge say it in words already. */}
      <span className="dn-recap__figures" aria-hidden="true">
        {vitals.hp}/{vitals.maxHp}
      </span>
    </span>
  )
}
