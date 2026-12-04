import type { Meta, StoryObj } from '@storybook/react-vite'
import { useEffect, useState } from 'react'
import { pokemonNow } from '../../domain/pokemon-now'
import { Screen } from '../Screen'
import { useBurst } from '../burst-cover'
import { Halos } from '../halos'
import { skyAt } from '../sky'
import { TitleScene } from '../title-scene'
import type { CastMember } from '../wanderers'
import { Note, Phone, Section, usePack } from './board'

/** A party of six for the board: species of the data pack under names players could give them. */
const PARTY = [
  { species: 'pikachu', name: 'Volt' },
  { species: 'bulbasaur', name: 'Mousse' },
  { species: 'charmander', name: 'Braise' },
  { species: 'squirtle', name: 'Écume' },
  { species: 'eevee', name: 'Noisette' },
  { species: 'psyduck', name: 'Migraine' },
] as const

function useParty(count: number): CastMember[] {
  const pack = usePack()
  return PARTY.slice(0, count).flatMap(({ species, name }) => {
    const found = pack.species[species]
    return found ? [{ id: `${species} ${name}`, name, species: found, female: false, dead: false }] : []
  })
}

function Joining() {
  // The halos given or not: taken away, no ring leaves any more and those out thin away.
  const [called, setCalled] = useState(true)
  return (
    <Phone>
      <Note>
        Denborn’s own (decision 357), to be judged here: the top screen while a session is joined. The den of every page, in the rain,
        its light turned red in four steps of colour as it turns blue on the import screen, and halos round it: rings on the ground that
        leave its rocks one after the other, every 0.8 s, widen for 2.4 s and thin out as they go (a whole line, then one pixel in two,
        then one in four). Their reds are the title’s lightning’s. The button takes the halos away and gives them back, as leaving the
        join screen does: no new ring leaves, and those out thin away in three steps.
      </Note>
      <div className="sb-tools">
        <button type="button" onClick={() => setCalled(!called)}>
          {called ? 'Leave the join screen' : 'Open the join screen'}
        </button>
      </div>
      <Section title="The red den, its halos">
        <Screen kind="scene" label="The red den">
          <TitleScene intro={false} still={false} lightning={false} light={called ? 'call' : 'den'} ground={called ? <Halos key="halos" /> : undefined} />
        </Screen>
      </Section>
      <Section title="With nothing moving (reduced motion, or the Options’ switch)">
        <Screen kind="scene" label="The red den, still">
          <TitleScene intro={false} still lightning={false} light="call" ground={<Halos key="halos" />} />
        </Screen>
      </Section>
    </Phone>
  )
}

const HOURS = [
  { hour: 6, name: 'Dawn: 6 and 7' },
  { hour: 12, name: 'Day: 8 to 16' },
  { hour: 18, name: 'Dusk: 17 to 19' },
  { hour: 23, name: 'Night: 20 to 5' },
] as const

function WaitingRoom() {
  const cast = useParty(3)
  return (
    <Phone>
      <Note>
        Denborn’s own (decision 358), to be judged here: the waiting room, which is the den once the session is reached. No rain. Its
        light is the hour of the device, by the hours a fight’s background goes by (decision 275): the pink veil of dawn, none by day,
        the orange one of dusk, the storm’s own night after. The veils of dawn and dusk are the fight’s; those who walk on the plain are
        dimmed by the night alone.
      </Note>
      {HOURS.map(({ hour, name }) => (
        <Section key={hour} title={name}>
          <Screen kind="scene" label={name}>
            <TitleScene intro={false} still={false} lightning={false} weather="clear" sky={skyAt(hour)} cast={cast} />
          </Screen>
        </Section>
      ))}
    </Phone>
  )
}

function Party() {
  const [count, setCount] = useState(6)
  const cast = useParty(count)
  return (
    <Phone>
      <Note>
        The den once in a session (decision 360): every member of the party on the plain round it, six at most, all at once and with no
        turns. A member who comes in walks in from a bottom corner; one who leaves runs out by the nearer one.
      </Note>
      <div className="sb-tools">
        <button type="button" onClick={() => setCount(count === 6 ? 3 : 6)}>
          {count === 6 ? 'Three leave' : 'Three come in'}
        </button>
      </div>
      <Section title="A party round the den, by day">
        <Screen kind="scene" label="A party round the den">
          <TitleScene intro={false} still={false} lightning={false} weather="clear" sky={skyAt(12)} cast={cast} stage={6} />
        </Screen>
      </Section>
      <Section title="With nothing moving">
        <Screen kind="scene" label="A party round the den, still">
          <TitleScene intro={false} still lightning={false} weather="clear" sky={skyAt(21)} cast={cast} stage={6} />
        </Screen>
      </Section>
    </Phone>
  )
}

/** Where the board's player stands: before a code is entered, while the session is reached, or in its waiting room. */
type Reach = { at: 'code' } | { at: 'reaching'; answersIn: number } | { at: 'room' }

function Reaching() {
  const [reach, setReach] = useState<Reach>({ at: 'code' })
  const [hour, setHour] = useState(12)
  const cast = useParty(1)
  // The session answers after a while, as a relay does.
  useEffect(() => {
    if (reach.at !== 'reaching') return
    const answer = window.setTimeout(() => setReach({ at: 'room' }), reach.answersIn)
    return () => window.clearTimeout(answer)
  }, [reach])
  const burst = useBurst(reach.at === 'reaching')
  // Under the burst the den stays as it was; once the burst starts to draw back it is the waiting room.
  const room = reach.at === 'room' && !burst.holding
  return (
    <Phone>
      <Note>
        Denborn’s own (decisions 358 and 374), to be judged here: the loading screen. Once a code is entered the den’s red light
        bursts out of its pit and covers the top screen in 0.32 s, a ragged front with a pale edge; behind it red flows in bands that
        rush outward for as long as the session is being reached, and no longer: a session reached at once is covered 0.4 s. Then it
        draws back into the pit in 0.36 s, onto the den as it now is: no rain, the light of the device’s hour, and the player’s
        character once chosen. Under the burst the den changes at once, unseen. Its reds are the title’s. With reduced motion there
        is no burst: the den changes at once. What the bottom screen does meanwhile is on “Screens/Session”, “Join”.
      </Note>
      <div className="sb-tools">
        <button type="button" onClick={() => setReach({ at: 'reaching', answersIn: 100 })}>
          Enter a code: reached at once
        </button>
        <button type="button" onClick={() => setReach({ at: 'reaching', answersIn: 3500 })}>
          Enter a code: reached in 3.5 s
        </button>
        <button type="button" onClick={() => setReach({ at: 'code' })}>
          Back to the code
        </button>
        <button type="button" onClick={() => setHour(hour === 12 ? 22 : 12)}>
          {hour === 12 ? 'At night' : 'By day'}
        </button>
      </div>
      <Section title={reach.at === 'code' ? 'The join screen' : reach.at === 'reaching' ? 'Reaching the session' : 'The waiting room'}>
        <Screen kind="scene" label="Reaching a session">
          <TitleScene
            intro={false}
            still={false}
            lightning={false}
            light={room ? 'den' : 'call'}
            weather={room ? 'clear' : 'rain'}
            sky={room ? skyAt(hour) : undefined}
            cast={room ? cast : undefined}
            ground={room ? undefined : <Halos key="halos" />}
            cover={burst.cover}
          />
        </Screen>
      </Section>
    </Phone>
  )
}

function Evolving() {
  const pack = usePack()
  const cast = useParty(4)
  const [evolved, setEvolved] = useState(0)
  const [said, setSaid] = useState(0)
  const [hour, setHour] = useState(12)
  // Volt, the first of the party, evolves: it is Raichu on the plain from then on, and was Pikachu.
  const raichu = pack.species.raichu
  const pikachu = pack.species.pikachu
  const now = cast.map((member, place) => (place === 0 && evolved > 0 && raichu ? { ...member, species: raichu } : member))
  return (
    <Phone>
      <Note>
        Denborn’s own (decisions 366 and 375), to be judged here: a character evolving on the den. Everyone on the plain stops and
        turns to the den, whose light goes out. The one evolving jumps into the den, then up, and stays in the air over it; a “!”
        comes over everyone else and the sky darkens while it does not move. It then changes as in the games: it grows to twice its
        size and turns to a white shape, which goes back and forth between its two forms, fourteen times, faster and faster, and
        flashes larger still. In its new form it comes down into the den and jumps back to where it stood; the light rises again and
        everyone walks on. The app says “Volt has evolved!” once it has changed. With reduced motion none of it is played: only
        what is said.
      </Note>
      <div className="sb-tools">
        <button type="button" onClick={() => setEvolved(evolved + 1)}>
          Volt evolves
        </button>
        <button type="button" onClick={() => setEvolved(0)}>
          Volt is Pikachu again
        </button>
        <button type="button" onClick={() => setHour(hour === 12 ? 22 : 12)}>
          {hour === 12 ? 'At night' : 'By day'}
        </button>
      </div>
      <Section title={said === evolved && evolved > 0 ? 'Volt has evolved!' : 'The party round the den'}>
        <Screen kind="scene" label="A character evolves">
          <TitleScene
            intro={false}
            still={false}
            lightning={false}
            weather="clear"
            sky={skyAt(hour)}
            cast={now}
            stage={6}
            evolution={evolved > 0 && pikachu && now[0] ? { id: now[0].id, from: pikachu, serial: evolved } : undefined}
            onEvolved={() => setSaid(evolved)}
          />
        </Screen>
      </Section>
    </Phone>
  )
}

/** A Wash Rotom of the party changes into Heat Rotom, played as an evolution is: on the board until the owner rules on it. */
function ChangingForm() {
  const pack = usePack()
  const cast = useParty(4)
  const [changed, setChanged] = useState(0)
  const [said, setSaid] = useState(0)
  // Lessive, the first of the party, is a Wash Rotom, and becomes a Heat Rotom.
  const rotom = pack.species.rotom
  const wash = pokemonNow(pack, { species: 'rotom', gender: 'N', form: 'rotomwash' })
  const heat = pokemonNow(pack, { species: 'rotom', gender: 'N', form: 'rotomheat' })
  const lessive = rotom && wash && heat ? { id: 'rotom Lessive', name: 'Lessive', species: changed > 0 ? heat : wash, female: false, dead: false } : undefined
  const now = lessive ? [lessive, ...cast.slice(1)] : cast
  return (
    <Phone>
      <Note>
        <strong>To decide: a character changes form on the den (decisions 375 and 389).</strong> A form changed outside a fight is played as an
        evolution is, the same moment from end to end: the den’s light goes out, the one changing jumps up over it, turns to a white shape that
        goes back and forth between its two forms, and comes down in its new one. Only the words differ: “Lessive has changed form!”. In the app
        it is played for a form changed from the hub, and for one a fight left behind (a frozen Sky Shaymin back in its Land Forme, decision
        393). The app does not play it until the owner rules.
      </Note>
      <div className="sb-tools">
        <button type="button" onClick={() => setChanged(changed + 1)}>
          Lessive changes into Heat Rotom
        </button>
        <button type="button" onClick={() => setChanged(0)}>
          Lessive is Wash Rotom again
        </button>
      </div>
      <Section title={said === changed && changed > 0 ? 'Lessive has changed form!' : 'The party round the den'}>
        <Screen kind="scene" label="A character changes form">
          <TitleScene
            intro={false}
            still={false}
            lightning={false}
            weather="clear"
            sky={skyAt(12)}
            cast={now}
            stage={6}
            evolution={changed > 0 && wash && now[0] ? { id: now[0].id, from: wash, serial: changed } : undefined}
            onEvolved={() => setSaid(changed)}
          />
        </Screen>
      </Section>
    </Phone>
  )
}

const meta = { title: 'Screens/Session den' } satisfies Meta
export default meta

export const JoiningASession: StoryObj = { name: 'Joining: the red den', render: () => <Joining /> }
export const ReachingASession: StoryObj = { name: 'Reaching: the burst', render: () => <Reaching /> }
export const TheWaitingRoom: StoryObj = { name: 'The waiting room, by the hour', render: () => <WaitingRoom /> }
export const ACharacterEvolves: StoryObj = { name: 'A character evolves', render: () => <Evolving /> }
export const ThePartyRoundTheDen: StoryObj = { name: 'The party round the den', render: () => <Party /> }
export const ACharacterChangesForm: StoryObj = { name: 'To decide: a character changes form', render: () => <ChangingForm /> }
