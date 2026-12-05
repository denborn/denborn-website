/**
 * A move script of Black and White 2's (decision 483), read as text
 * (bw-script-text.ts), made the app's own program: each command with its
 * arguments as numbers, a label as the index of its command, a move named by
 * `ChangeScript` as the game data's id, a sound as its name. The script
 * constants come from the decompilation's macro file
 * (`include/asm/btlv_effvm.inc`, `.set NAME, value` lines), read as text.
 * What it cannot resolve stops it.
 */
import type { BwProgram } from '../../../src/animations/bw/script.ts'
import { type ScriptText, ScriptTextError } from './bw-script-text.ts'

/** The `.set NAME, value` constants of the macro file. */
export function macroConstants(text: string): Map<string, number> {
  const constants = new Map<string, number>()
  for (const line of text.split('\n')) {
    const set = /^\s*\.set\s+([A-Za-z_][A-Za-z0-9_]*)\s*,\s*(-?(?:0x[0-9a-f]+|\d+))\s*$/i.exec(line)
    if (set?.[1] && set[2]) constants.set(set[1], set[2].startsWith('-') ? -Number(set[2].slice(1)) : Number(set[2]))
  }
  return constants
}

/** The commands that jump, and which of their arguments is a label. */
const LABEL_ARGUMENT: Record<string, number> = { Jump: 0, IfVarConst: 3 }

/** A script made the app's program. */
export function compileScript(script: ScriptText, constants: ReadonlyMap<string, number>): BwProgram {
  const commands = script.commands
    .filter((command) => command.op !== 'ScriptHeader')
    .map((command) => {
      const labelAt = LABEL_ARGUMENT[command.op]
      const args = command.args.map((arg, index): number | string => {
        if (typeof arg === 'number') return arg
        if (index === labelAt) {
          const target = script.labels[arg]
          if (target === undefined) throw new ScriptTextError(`line ${command.line}: no label ${arg}`)
          // Labels count ScriptHeader, which the program leaves out.
          return target - headerBefore(script, target)
        }
        if (command.op === 'ChangeScript' && arg.startsWith('MOVE_')) return arg.slice(5).toLowerCase().replaceAll('_', '')
        if (arg.startsWith('SEQ_SE_')) return arg
        const value = constants.get(arg)
        if (value === undefined) throw new ScriptTextError(`line ${command.line}: no constant ${arg}`)
        return value
      })
      return [command.op, ...args] as [string, ...(number | string)[]]
    })
  return {
    variants: script.variants.map((variant) => {
      const at = script.labels[variant] ?? 0
      return at - headerBefore(script, at)
    }),
    commands,
  }
}

/** How many ScriptHeader commands come before an index. */
function headerBefore(script: ScriptText, index: number): number {
  return script.commands.slice(0, index).filter((command) => command.op === 'ScriptHeader').length
}
