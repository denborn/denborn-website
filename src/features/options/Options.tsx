import { useEffect, useState } from 'react'
import { loadDataPack } from '../../data/pack'
import { battleSpriteUrls } from '../../data/sprites'
import { LANGUAGES, setLanguage, useLanguage, useMessages } from '../../i18n'
import { probeRelay } from '../../network/relay-probe'
import type { OfflineState } from '../../pwa/use-offline-status'
// From the kit's own files, not its one door (src/ui/index.ts): what every visit starts from brings only the pieces it shows.
import { DualScreen } from '../../ui/DualScreen'
import { Screen } from '../../ui/Screen'
import { OptionButton } from '../../ui/controls'
import { StepHeader } from '../../ui/forms'
import { DEN, DenScreen } from '../home/DenScreen'
import { SPRITES_KEPT, setSpritesKept, useSpritesKept } from './sprites-kept'
import { TEXT_SPEEDS, setTextSpeed, useTextSpeed } from './text-speed'
import { SoundChoices } from './SoundChoices'
import { BATTLE_ANIMATIONS, setBattleAnimations, useBattleAnimations } from './battle-animations'
import { TITLE_ANIMATIONS, setTitleAnimation, useTitleAnimation } from './title-animation'

type RelayCheck = { state: 'idle' } | { state: 'checking' } | { state: 'ok'; ms: number } | { state: 'failed' }
type PackState = { state: 'loading' } | { state: 'ok'; version: string; species: number; moves: number; sprites: number } | { state: 'failed' }
type EngineCheck = { state: 'idle' } | { state: 'checking' } | { state: 'ok'; rounds: number; ms: number } | { state: 'failed' }

export interface OptionsProps {
  offline: OfflineState
  /** Opens the credits (decision 184). */
  onCredits: () => void
  onBack: () => void
}

/** A megabyte, as the games and phones count them. */
const MEGABYTE = 1_048_576

/** The device's choices (the language, the speed of a fight's text, whether the title screen moves), and a check of everything the app relies on: its data, the battle engine, the offline cache, the relay. */
export function Options({ offline, onCredits, onBack }: OptionsProps) {
  const t = useMessages()
  const spritesKept = useSpritesKept()
  const [relay, setRelay] = useState<RelayCheck>({ state: 'idle' })
  const [engine, setEngine] = useState<EngineCheck>({ state: 'idle' })
  const [pack, setPack] = useState<PackState>({ state: 'loading' })

  useEffect(() => {
    let cancelled = false
    loadDataPack().then(
      (data) => {
        // A female form is drawn with its species' female pictures (decision 409): every other form has its own (decision 389).
        const sprites = battleSpriteUrls([...Object.values(data.species), ...Object.values(data.forms).filter((form) => form.kind !== 'gender')]).length
        if (!cancelled) setPack({ state: 'ok', version: data.version, species: Object.keys(data.species).length, moves: Object.keys(data.moves).length, sprites })
      },
      () => {
        if (!cancelled) setPack({ state: 'failed' })
      },
    )
    return () => {
      cancelled = true
    }
  }, [])

  // The engine is its own chunk: it is only fetched (or read from the offline cache) here, on demand.
  const checkEngine = (): void => {
    setEngine({ state: 'checking' })
    const startedAt = performance.now()
    import('../../battle/self-check').then(
      ({ runEngineSelfCheck }) => {
        try {
          const { rounds } = runEngineSelfCheck()
          setEngine({ state: 'ok', rounds, ms: Math.round(performance.now() - startedAt) })
        } catch {
          setEngine({ state: 'failed' })
        }
      },
      () => setEngine({ state: 'failed' }),
    )
  }

  const checkRelay = (): void => {
    setRelay({ state: 'checking' })
    probeRelay().then(
      (ms) => setRelay({ state: 'ok', ms }),
      () => setRelay({ state: 'failed' }),
    )
  }

  const offlineText = { unsupported: t.system.offlineUnsupported, preparing: t.system.offlinePreparing, sprites: t.system.offlineSprites(offline.sprites?.done ?? 0, offline.sprites?.of ?? 0), ready: t.system.offlineReady }[offline.status]
  const relayText = { idle: '', checking: t.system.relayChecking, ok: relay.state === 'ok' ? t.system.relayOk(relay.ms) : '', failed: t.system.relayFailed }[relay.state]
  const packText = pack.state === 'ok' ? t.system.dataPackOk(pack.version, pack.species, pack.moves) : pack.state === 'loading' ? t.system.dataPackLoading : t.system.dataPackFailed
  const engineText = { idle: '', checking: t.system.engineChecking, ok: engine.state === 'ok' ? t.system.engineOk(engine.rounds, engine.ms) : '', failed: t.system.engineFailed }[engine.state]

  return (
    <DualScreen>
      <DenScreen key={DEN} label={t.options.title} />
      <Screen kind="menu" label={t.options.title} scrolls>
        <StepHeader title={t.options.title} />
        <div className="dn-stack">
          <DeviceChoices />

          <section aria-labelledby="system-title" className="dn-entry">
            <h2 id="system-title" className="dn-label">
              {t.system.title}
            </h2>
            <dl className="dn-facts">
              <dt>{t.system.appVersion}</dt>
              <dd>{__APP_VERSION__}</dd>
              <dt>{t.system.engineVersion}</dt>
              <dd>@pkmn/sim {__ENGINE_VERSION__}</dd>
              <dt>{t.system.dataPack}</dt>
              {/* The value itself is the list's; what is read out when it changes is inside it. */}
              <dd>
                <span role="status">{packText}</span>
              </dd>
              <dt>{t.system.offline}</dt>
              {/* The count of sprites is not read out as it moves; the two states around it are. */}
              <dd>
                <span role={offline.status === 'sprites' ? undefined : 'status'}>{offlineText}</span>
              </dd>
              <dt>{t.system.engine}</dt>
              <dd>
                <span role="status">{engineText}</span>
              </dd>
              <dt>{t.system.relay}</dt>
              <dd>
                <span role="status">{relayText}</span>
              </dd>
            </dl>
            {/* Which sprites are kept for offline use (decision 385): those of what the device plays, or all of them, with what that costs. */}
            <div role="radiogroup" aria-label={t.system.spritesKept} className="dn-entry">
              <span className="dn-label">{t.system.spritesKept}</span>
              <p className="dn-note">{t.system.spritesKeptHint(pack.state === 'ok' ? pack.sprites : 0, Math.round(__SPRITES_BYTES__ / MEGABYTE))}</p>
              <div className="dn-row">
                {SPRITES_KEPT.map((kept) => (
                  <OptionButton key={kept} role="radio" aria-checked={spritesKept === kept} onClick={() => setSpritesKept(kept)}>
                    {t.system.spritesKeptChoices[kept]}
                  </OptionButton>
                ))}
              </div>
            </div>
            <div className="dn-row">
              <OptionButton onClick={checkEngine} disabled={engine.state === 'checking'}>
                {t.system.engineCheck}
              </OptionButton>
              <OptionButton onClick={checkRelay} disabled={relay.state === 'checking'}>
                {t.system.relayCheck}
              </OptionButton>
            </div>
            {offline.updateAvailable && (
              <p className="dn-note" role="status">
                {t.system.updateAvailable}{' '}
                <OptionButton primary onClick={offline.applyUpdate}>
                  {t.system.updateNow}
                </OptionButton>
              </p>
            )}
          </section>
          <p className="dn-note">{t.app.notice}</p>
          <div className="dn-row">
            <OptionButton onClick={onCredits}>{t.credits.open}</OptionButton>
          </div>
        </div>
        <div className="dn-foot">
          <OptionButton onClick={onBack} data-sound="back">{t.nav.back}</OptionButton>
        </div>
      </Screen>
    </DualScreen>
  )
}

/**
 * The device's own choices: the language, the speed of a fight's text,
 * whether the title screen moves, whether a fight plays its animations
 * (decision 443), and its sound (decision 442). The Options
 * have them, and so has a session (decision 360), where nothing else of the
 * Options is offered.
 */
export function DeviceChoices() {
  const t = useMessages()
  const language = useLanguage()
  const textSpeed = useTextSpeed()
  const titleAnimation = useTitleAnimation()
  return (
    <>
      <div role="radiogroup" aria-label={t.language.label} className="dn-entry">
        <span className="dn-label">{t.language.label}</span>
        <div className="dn-row">
          {LANGUAGES.map((code) => (
            <OptionButton key={code} role="radio" aria-checked={language === code} onClick={() => setLanguage(code)}>
              {t.language[code]}
            </OptionButton>
          ))}
        </div>
      </div>

      <div role="radiogroup" aria-label={t.options.textSpeed} className="dn-entry">
        <span className="dn-label">{t.options.textSpeed}</span>
        <p className="dn-note">{t.options.textSpeedHint}</p>
        <div className="dn-row">
          {TEXT_SPEEDS.map((speed) => (
            <OptionButton key={speed} role="radio" aria-checked={textSpeed === speed} onClick={() => setTextSpeed(speed)}>
              {t.options.textSpeeds[speed]}
            </OptionButton>
          ))}
        </div>
      </div>

      <div role="radiogroup" aria-label={t.options.titleAnimation} className="dn-entry">
        <span className="dn-label">{t.options.titleAnimation}</span>
        <p className="dn-note">{t.options.titleAnimationHint}</p>
        <div className="dn-row">
          {TITLE_ANIMATIONS.map((animation) => (
            <OptionButton key={animation} role="radio" aria-checked={titleAnimation === animation} onClick={() => setTitleAnimation(animation)}>
              {t.options.titleAnimations[animation]}
            </OptionButton>
          ))}
        </div>
      </div>

      <BattleAnimationsChoice />

      <SoundChoices />
    </>
  )
}

/** The Battle scene choice (decisions 443, 476 and 481): whether a fight plays its animations. */
export function BattleAnimationsChoice() {
  const t = useMessages()
  const animations = useBattleAnimations()
  return (
    <div role="radiogroup" aria-label={t.options.battleAnimations} className="dn-entry">
      <span className="dn-label">{t.options.battleAnimations}</span>
      <p className="dn-note">{t.options.battleAnimationsHint}</p>
      <div className="dn-row">
        {BATTLE_ANIMATIONS.map((choice) => (
          <OptionButton key={choice} role="radio" aria-checked={animations === choice} onClick={() => setBattleAnimations(choice)}>
            {t.options.battleAnimationChoices[choice]}
          </OptionButton>
        ))}
      </div>
    </div>
  )
}
