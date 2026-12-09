import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { sampleRules } from '../../domain/samples'
import { DualScreenFrame } from '../../ui'
import { Device, Note, Phone, usePack } from '../../ui/stories/board'
import { EncounterDex } from './EncounterDex'
import { sampleQuarry } from './samples'

function InThePokedex({ prepared }: { prepared: boolean }) {
  const pack = usePack()
  const rules = sampleRules(pack, 4)
  const [said, setSaid] = useState('')
  const [full, setFull] = useState(false)
  let made = 0
  return (
    <Phone>
      <Note>
        Decisions 575 and 582, to be judged here: an encounter {prepared ? 'prepared' : 'not begun yet, in its campaign’s place (here the desert)'}, in a Pokédex. The top
        screen is where it is fought, as a fight will draw it, with the enemy looked at where a foe stands. INFOS: its name, its place and its weather on wheels,
        its hour in a box. Their Bag: every item that does something from a Bag on a wheel, how many of the one in the middle in a box. POKÉMON: its line on a
        wheel, the green way to a new enemy last; beside it the one in the middle, EDIT, the arrows that move it along the line, REMOVE. EDIT, or a new enemy,
        opens the steps of a character’s creation, with the enemy’s level where a character has its roleplay attributes, PP UPS among its moves, and a last step
        for what it holds, how it starts a fight, its class and what happens to it at 0 HP. SAVE keeps the encounter; the arrow at the top left leaves, and asks
        first once something changed. {said}
      </Note>
      <div className="sb-tools">
        <button type="button" aria-pressed={full} onClick={() => setFull(!full)}>
          {full ? 'this device is full: a save fails' : 'a save is kept'}
        </button>
      </div>
      <Device width={412} height={660}>
        <DualScreenFrame route="encounters" depth={3}>
          <EncounterDex
            pack={pack}
            rules={rules}
            place="desert"
            encounter={prepared ? { ...sampleQuarry(pack, rules), scene: { background: 'earthy-cave', hour: 21, weather: 'rain' } } : undefined}
            newId={() => `board-enemy-${Date.now()}-${made++}`}
            onSave={(saved) => {
              if (full) return { ok: false, reason: 'full' }
              setSaid(`Kept: “${saved.name}”, ${saved.enemies.length} enemies, ${saved.bag.length} kinds of item.`)
              return { ok: true }
            }}
            onRemove={() => setSaid('The encounter was removed.')}
            onDone={() => undefined}
            onLeave={() => setSaid('The encounter was left with nothing kept.')}
          />
        </DualScreenFrame>
      </Device>
    </Phone>
  )
}

const meta = { title: 'Screens/Encounters' } satisfies Meta
export default meta

/** An encounter already prepared: a boss between two minions. */
export const InPokedex: StoryObj = { name: 'An encounter, in the Pokédex', render: () => <InThePokedex prepared /> }
export const NewInPokedex: StoryObj = { name: 'A new encounter, in the Pokédex', render: () => <InThePokedex prepared={false} /> }
