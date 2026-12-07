import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { BattlePlate, MessageBox, ScenePlate, type SceneSide, Screen } from '..'
import { MISSING_SPRITE_URL, battleSpriteUrl } from '../../data/sprites'
import { en } from '../../i18n/en'
import { fr } from '../../i18n/fr'
import { FightLoading } from '../fight-loading'
import { LoadingMark } from '../loading-mark'
import { FightScene, type SceneFighter } from '../fight-scene'
import { Note, Phone, useBattleText, useLocale, usePack } from './board'

function Loading() {
  const pack = usePack()
  const locale = useLocale()
  const text = useBattleText()
  const [ready, setReady] = useState(false)
  const fighter = (side: SceneSide, id: string): SceneFighter | undefined => {
    const species = pack.species[id]
    if (!species) return undefined
    const url = battleSpriteUrl(species, { back: side === 'near' })
    return { id, url: url ?? MISSING_SPRITE_URL, mirrored: side === 'near' && url === undefined, pose: 'standing' }
  }
  const name = (id: string): string => pack.species[id]?.name[locale] ?? id
  return (
    <Phone>
      <Note>
        A fight’s loading screen (decisions 526, 530 and 558): after the fight’s entry, while its 3D scene or a Pokémon’s picture has not
        come, both screens are the app’s loading screen, as every other loading screen: the menu’s black on both, the rocking ball and
        its words on the bottom one, over all the fight’s screens hold, its plates, its message band and its commands. The fight goes on
        under it (the round’s timer runs): nothing of it waits on the loading screen. It waits as long as it takes: a picture that cannot
        come is MissingNo. after 20 s, and a place that cannot come says so where the scene would be. Once everything has come, both
        screens come back from black as the entry itself ends (0.2 s); with reduced motion, at once. Measured on an emulated phone
        (CPU 4×), nothing cached: a first fight in the forest waits 10 s after its entry on a fast mobile network and 51 s on a slow
        one, in the city 13 s and 67 s; the next fight, and every return to a fight, 0.25 s. IT HAS COME plays how it goes; START AGAIN
        brings it back.
      </Note>
      <div className="sb-tools">
        <button type="button" onClick={() => setReady(true)}>
          IT HAS COME
        </button>
        <button type="button" onClick={() => setReady(false)}>
          START AGAIN
        </button>
      </div>
      <Screen kind="scene" label="A fight’s loading screen" cover={<FightLoading ready={ready} />}>
        <FightScene place="forest" hour={12} weather="clear" waiting="choosing" near={fighter('near', 'pikachu')} far={fighter('far', 'machop')} label={`${name('machop')}, ${name('pikachu')}`} />
        <ScenePlate side="far" id="machop">
          <BattlePlate side="far" letter="A" name={name('machop')} level={13} gender="M" hp={30} maxHp={36} text={text} />
        </ScenePlate>
        <ScenePlate side="near" id="pikachu">
          <BattlePlate side="near" letter="A" name={name('pikachu')} level={16} gender="F" hp={37} maxHp={46} text={text} own />
        </ScenePlate>
        <div className="dn-scene__message">
          <MessageBox text={text.messages.prompt(name('pikachu'))} />
        </div>
      </Screen>
      <Screen
        kind="touch"
        label="Its touch screen"
        inert={!ready}
        cover={
          <FightLoading ready={ready}>
            <LoadingMark label={(locale === 'fr' ? fr : en).nav.loading} />
          </FightLoading>
        }
      />
    </Phone>
  )
}

const meta = { title: 'Components/A fight’s loading screen' } satisfies Meta
export default meta

export const TheLoadingScreen: StoryObj = { name: 'The loading screen', render: () => <Loading /> }
