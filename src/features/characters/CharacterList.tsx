import type { DataPack } from '../../data/types'
import { pokemonNow } from '../../domain/pokemon-now'
import { useLanguage, useMessages } from '../../i18n'
import type { Messages } from '../../i18n/en'
import type { CharacterDocument } from '../../shared/schema/character'
import type { Stored } from '../../storage/library'
import { DualScreen, OptionButton, type PickStripItem, Screen } from '../../ui'
import { usePrefersReducedMotion } from '../../ui/reduced-motion'
import { DEN, DenScreen } from '../home/DenScreen'
import { useTitleAnimation } from '../options/title-animation'
import { DenCarousel } from './DenCarousel'
import { castOf } from './cast'
import { tell, unreadable } from './told'

export interface CharacterListProps {
  pack: DataPack
  entries: readonly Stored<CharacterDocument>[]
  /** False when the browser keeps nothing past the visit. */
  kept: boolean
  /** The one shown, by the id it is kept under; the first when it is not among them. */
  shown?: string | undefined
  /** Another one is shown. */
  onShow: (id: string) => void
  onBack: () => void
  onNew: () => void
  /** Opens the screen that takes in a character from its file, link or QR code. */
  onImport: () => void
  /** Opens the sheet of one of them, by the id it is kept under. */
  onOpen: (id: string) => void
}

/**
 * The characters kept on this device: on the top screen they are on the plain
 * round the den, each under its name (decision 225), the living walking, the
 * dead in the den's light (decision 228). On the bottom screen, inside the
 * den (decisions 241 to 244), one is shown at a time, large and alive on its ground, what is told
 * of it on a small sheet beside it, SHEET under that to open its sheet; the
 * arrows and a swipe go round them all, and a strip of their icons across the
 * screen picks one directly. The den is the one of every
 * other page, so it carries on from the home and back.
 */
export function CharacterList({ pack, entries, kept, shown, onShow, onBack, onNew, onImport, onOpen }: CharacterListProps) {
  const language = useLanguage()
  const messages = useMessages()
  const text = messages.characters
  // Nothing moves by itself with reduced motion, nor with the Options' switch off (decision 206): the rain stands, and so do they.
  const reduced = usePrefersReducedMotion()
  const switchedOff = useTitleAnimation() === 'off'
  const still = reduced || switchedOff
  const cast = castOf(entries, pack)

  return (
    <DualScreen>
      <DenScreen key={DEN} label={text.title} cast={cast} />
      <Screen kind="den" label={text.title}>
        <DenCarousel
          title={text.title}
          entries={entries.map((entry) => ({ id: entry.id, told: tell(entry, pack, language, messages), strip: itemOf(entry, pack, text) }))}
          shown={shown}
          onShow={onShow}
          empty={text.empty}
          levelLabel={text.level}
          labels={{ previous: text.previous, next: text.next, strip: text.strip }}
          still={still}
          notice={
            !kept && (
              <p className="dn-note dn-note--error" role="alert">
                {text.notKept}
              </p>
            )
          }
          under={(id) => (
            <OptionButton secondary onClick={() => onOpen(id)}>
              {text.sheet}
            </OptionButton>
          )}
          foot={
            <>
              <OptionButton onClick={onBack} data-sound="back">{messages.nav.back}</OptionButton>
              <OptionButton primary onClick={onNew}>
                {text.new}
              </OptionButton>
              <OptionButton secondary onClick={onImport}>
                {messages.import.entry}
              </OptionButton>
            </>
          }
        />
      </Screen>
    </DualScreen>
  )
}

/** A kept entry in the strip: its species' icon, the "?" for one that cannot be told, under its name. */
function itemOf(entry: Stored<CharacterDocument>, pack: DataPack, text: Messages['characters']): PickStripItem {
  if (!entry.read.ok) return { id: entry.id, num: 0, name: unreadable(entry, text) }
  return { id: entry.id, num: pokemonNow(pack, entry.read.value)?.iconCell ?? 0, name: entry.read.value.nickname }
}
