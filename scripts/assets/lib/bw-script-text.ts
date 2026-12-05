/**
 * Black 2 and White 2's move animations as their decompilation writes them
 * (decision 483): one text file a script, the effect machine's commands as
 * assembler macros (`res/battle/animations/moves/<move>.s` of
 * fuddlesworth/pokebw2 at commit 0d9be105). Read here as text into a list of
 * commands, each with its arguments as written: a number, or a name the
 * conversion resolves. Nothing in the file is run, and nothing is taken from
 * the decompilation but what its scripts say.
 */

/** One command as written: its name, its arguments, and its line, for a message. */
export interface ScriptCommand {
  op: string
  args: (number | string)[]
  line: number
}

export interface ScriptText {
  /** The commands in order. */
  commands: ScriptCommand[]
  /** Where each label is: the index of the command that follows it. */
  labels: Record<string, number>
  /** The labels `ScriptVariant` names, in order: a script's variants. */
  variants: string[]
}

export class ScriptTextError extends Error {}

const NUMBER = /^-?(0x[0-9a-f]+|\d+)$/i
const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/

/** An argument as written: a number (decimal or hex, maybe negative; TRUE and FALSE as 1 and 0), or a name. */
function argument(text: string, line: number): number | string {
  const value = text.trim()
  if (value === 'TRUE') return 1
  if (value === 'FALSE') return 0
  if (NUMBER.test(value)) return value.startsWith('-') ? -Number(value.slice(1)) : Number(value)
  if (NAME.test(value)) return value
  throw new ScriptTextError(`line ${line}: an argument that is neither a number nor a name: ${value}`)
}

/** Reads a script's text. A line it does not know stops it. */
export function readScriptText(text: string): ScriptText {
  const commands: ScriptCommand[] = []
  const labels: Record<string, number> = {}
  const variants: string[] = []
  text.split('\n').forEach((raw, index) => {
    const line = index + 1
    const code = raw.replace(/\/\/.*$/, '').trim()
    if (code === '' || code.startsWith('#include') || code.startsWith('.balign')) return
    const label = /^([A-Za-z_][A-Za-z0-9_]*):$/.exec(code)
    if (label?.[1]) {
      if (label[1] in labels) throw new ScriptTextError(`line ${line}: the label ${label[1]} twice`)
      labels[label[1]] = commands.length
      return
    }
    const command = /^([A-Za-z][A-Za-z0-9]*)(?:\s+(.*))?$/.exec(code)
    if (!command?.[1]) throw new ScriptTextError(`line ${line}: not a command: ${code}`)
    const args = command[2] ? command[2].split(',').map((each) => argument(each, line)) : []
    if (command[1] === 'ScriptVariant') {
      const [name] = args
      if (typeof name !== 'string') throw new ScriptTextError(`line ${line}: a variant that is not a label`)
      variants.push(name)
      return
    }
    commands.push({ op: command[1], args, line })
  })
  for (const variant of variants) if (!(variant in labels)) throw new ScriptTextError(`the variant ${variant} has no label`)
  return { commands, labels, variants }
}

/** The move a script animates, from its first line (`// MOVE_FLAMETHROWER's animation: ...`), as the game data names moves; none for a script past the last move. */
export function scriptMove(text: string): string | undefined {
  const named = /^\/\/ MOVE_([A-Z0-9_]+)'s animation/.exec(text)
  return named?.[1] ? named[1].toLowerCase().replaceAll('_', '') : undefined
}
