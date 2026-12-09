/**
 * Puts groups of overrides or handlers together into the one object the
 * engine reads them from.
 *
 * The engine keeps one function a name. Spread into one object, the later of
 * two groups that define the same name would replace the earlier without a
 * word, and a rule of the game would stop running: so a name two groups
 * define is refused here, when the format is made.
 */
export function together(...groups: readonly object[]): Record<string, unknown> {
  const all: Record<string, unknown> = {}
  for (const group of groups) {
    for (const [name, value] of Object.entries(group)) {
      if (Object.hasOwn(all, name)) throw new Error(`Two groups of the format define "${name}": the engine would keep only the later one`)
      all[name] = value
    }
  }
  return all
}
