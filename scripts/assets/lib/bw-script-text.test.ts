import { describe, expect, it } from 'vitest'
import { ScriptTextError, readScriptText, scriptMove } from './bw-script-text.ts'

/** A made-up script in the decompilation's way of writing them. */
const SCRIPT = `// MOVE_MADE_UP's animation: member 1 of a/0/6/5

#include "asm/btlv_effvm.inc"

    ScriptHeader 2
    ScriptVariant First
    ScriptVariant Second

First:
    CameraMovePreset 1, 15, 24, 0, 0 // a comment
    Wait EFFECT_VM_WAIT_ALL
    MultiCellSpriteMoveXY EFFECT_VM_ATTACKER, 1, -0xc000, 0, 12, 0, 0
    SetYield FALSE
Second:
    Jump First
    End
    .balign 4
`

describe("a script of Black and White 2's, as text", () => {
  it('reads its commands, numbers in either base and maybe negative, names, labels and variants', () => {
    const read = readScriptText(SCRIPT)
    expect(read.commands.map(({ op, args }) => ({ op, args }))).toEqual([
      { op: 'ScriptHeader', args: [2] },
      { op: 'CameraMovePreset', args: [1, 15, 24, 0, 0] },
      { op: 'Wait', args: ['EFFECT_VM_WAIT_ALL'] },
      { op: 'MultiCellSpriteMoveXY', args: ['EFFECT_VM_ATTACKER', 1, -0xc000, 0, 12, 0, 0] },
      { op: 'SetYield', args: [0] },
      { op: 'Jump', args: ['First'] },
      { op: 'End', args: [] },
    ])
    expect(read.labels).toEqual({ First: 1, Second: 5 })
    expect(read.variants).toEqual(['First', 'Second'])
  })

  it('stops on what it does not know', () => {
    expect(() => readScriptText('    Wait 1 + 2')).toThrow(ScriptTextError)
    expect(() => readScriptText('    ScriptVariant Nowhere')).toThrow(ScriptTextError)
    expect(() => readScriptText('A:\nA:')).toThrow(ScriptTextError)
  })

  it("names the move a script animates, as the game data does, and none past the last move", () => {
    expect(scriptMove(SCRIPT)).toBe('madeup')
    expect(scriptMove('// Move 560, past the last move: member 560 of a/0/6/5')).toBeUndefined()
  })
})
