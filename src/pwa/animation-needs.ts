/**
 * Which of a fight's files a device keeps ahead for offline use (decision
 * 467): Showdown's pictures that stay on the scene (a weather, a terrain, the
 * doll); and, while the device plays animations, the shared ones, Struggle's,
 * and those of every move of the Pokémon it plays (a game master's device:
 * its campaigns' enemies' too), each with the sheets it draws and the sounds
 * it plays. Any other is kept the first time it plays. Pure: the holdings,
 * the list and the files read are handed in.
 */
import type { AnimationFile } from '../animations/animation'
import { filesOf } from '../animations/files'
import type { AnimationList } from '../animations/list'
import { SHARED_ANIMATIONS, animationsOfMove } from '../animations/which'
import type { DeviceHoldings } from './sprite-needs'

/** The animations to keep, by name, each once: those of the moves the device plays first, then the shared ones; none for a device that plays nothing. */
export function animationsToKeep(holdings: DeviceHoldings, list: AnimationList): string[] {
  const moves = [...holdings.characters, ...holdings.enemies].flatMap((pokemon) => (pokemon.moves ?? []).map((move) => move.id))
  if (moves.length === 0) return []
  const names = [...moves, 'struggle'].flatMap(animationsOfMove)
  return [...new Set([...names, ...SHARED_ANIMATIONS])].filter((name) => name in list.animations)
}

/** The addresses to keep, each once: Showdown's pictures, then each animation's file followed by its sheets and sounds, as far as its file is read. */
export function animationUrls(names: readonly string[], list: AnimationList, fileOf: (name: string) => AnimationFile | undefined): string[] {
  const urls = new Set(Object.values(list.pictures))
  for (const name of names) {
    const url = list.animations[name]
    if (!url) continue
    urls.add(url)
    const file = fileOf(name)
    if (!file) continue
    const { sheets, sounds } = filesOf(file)
    for (const id of sheets) if (list.sheets[id]) urls.add(list.sheets[id].url)
    for (const id of sounds) if (list.sounds[id]) urls.add(list.sounds[id])
  }
  return [...urls]
}
