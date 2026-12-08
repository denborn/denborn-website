/**
 * Tripwires on the engine's source.
 *
 * Denborn's adapter contains copies of a few engine functions with their
 * middle changed, wraps others, and mirrors the steps of some. Each depends on
 * the engine's code staying as it was when the adapter was written. This test
 * fingerprints that code: when an engine upgrade changes any of it, the test
 * fails and names what changed, so the matching part of the adapter is read
 * again before the new fingerprint is accepted.
 */
import { createHash } from 'node:crypto'
import { Battle, Dex, Pokemon, Side, toID } from '@pkmn/sim'
import { expect, it } from 'vitest'
import { engineClassNames } from './engine/names'

function fingerprint(value: unknown): string {
  if (typeof value !== 'function') throw new Error('Not a function: the engine no longer has it')
  return createHash('sha256').update(Function.prototype.toString.call(value)).digest('hex').slice(0, 16)
}

const probe = new Battle({ formatid: toID('gen9customgame') })
const actions = Object.getPrototypeOf(probe.actions) as Record<string, unknown>
const queue = Object.getPrototypeOf(probe.queue) as Record<string, unknown>
const battle = Battle.prototype as unknown as Record<string, unknown>
const pokemon = Pokemon.prototype as unknown as Record<string, unknown>
const side = Side.prototype as unknown as Record<string, unknown>
const moves = Dex.data.Moves as unknown as Record<string, Record<string, unknown>>
const abilities = Dex.data.Abilities as unknown as Record<string, Record<string, unknown>>
const conditions = Dex.data.Conditions as unknown as Record<string, Record<string, unknown>>

/** What each fingerprint guards in the adapter. */
const WATCHED: Record<string, unknown> = {
  // Copied with changes in engine/lines.ts.
  'Battle.validTargetLoc': battle.validTargetLoc,
  'Battle.getTarget': battle.getTarget,
  'Battle.getRandomTarget': battle.getRandomTarget,
  'Pokemon.getMoveTargets': pokemon.getMoveTargets,
  'Pokemon.isAdjacent': pokemon.isAdjacent,
  'Pokemon.adjacentFoes': pokemon.adjacentFoes,
  'Pokemon.getAtLoc': pokemon.getAtLoc,
  'Pokemon.getLocOf': pokemon.getLocOf,
  // Its own, not the one every object has.
  'Pokemon.toString': Object.getOwnPropertyDescriptor(Pokemon.prototype, 'toString')?.value as unknown,
  // Replaced in engine/agony.ts; the faint pipeline and the hit steps it relies on.
  'Battle.checkWin': battle.checkWin,
  'Battle.resolveFaints': battle.resolveFaints,
  'Pokemon.faint': pokemon.faint,
  'Pokemon.clearVolatile': pokemon.clearVolatile,
  'BattleActions.trySpreadMoveHit': actions.trySpreadMoveHit,
  'BattleActions.hitStepMoveHitLoop': actions.hitStepMoveHitLoop,
  'BattleActions.useMoveInner': actions.useMoveInner,
  'BattleActions.switchIn': actions.switchIn,
  // Wrapped in engine/turn-order.ts and engine/locks.ts.
  'Battle.getActionSpeed': battle.getActionSpeed,
  'Battle.runAction': battle.runAction,
  'BattleActions.runMove': actions.runMove,
  'Pokemon.getLockedMove': pokemon.getLockedMove,
  // Wrapped in engine/uses.ts: where a move is recorded as used, once its PP is paid (decisions 397 and 398).
  'Pokemon.moveUsed': pokemon.moveUsed,
  // Mirrored in engine/positions.ts and engine/format.ts.
  'Battle.swapPosition': battle.swapPosition,
  'Pokemon.setStatus': pokemon.setStatus,
  'Battle.calculatePP': battle.calculatePP,
  'Battle.start': battle.start,
  // The choice flow denborn-battle.ts feeds, and the actions it queues by hand.
  'Side.chooseMove': side.chooseMove,
  'Side.getChoiceIndex': side.getChoiceIndex,
  'Side.choosePass': side.choosePass,
  'Side.isChoiceDone': side.isChoiceDone,
  'Battle.commitChoices': battle.commitChoices,
  'BattleQueue.resolveAction': queue.resolveAction,
  'Pokemon.getMoves': pokemon.getMoves,
  // Replaced in engine/mod.ts, or relied on as they are (decision 63).
  'Moves.allyswitch.onHit': moves.allyswitch?.onHit,
  'Moves.revivalblessing.onTryHit': moves.revivalblessing?.onTryHit,
  'Moves.sketch.onHit': moves.sketch?.onHit,
  'Abilities.imposter.onSwitchIn': abilities.imposter?.onSwitchIn,
  'Conditions.futuremove.onEnd': conditions.futuremove?.onEnd,
  // Illusion, which the adapter tells by the Pokémon's view (decision 384): when it sets a disguise, and when it ends it.
  'Abilities.illusion.onBeforeSwitchIn': abilities.illusion?.onBeforeSwitchIn,
  'Abilities.illusion.onDamagingHit': abilities.illusion?.onDamagingHit,
  'Abilities.illusion.onEnd': abilities.illusion?.onEnd,
  'Abilities.illusion.onFaint': abilities.illusion?.onFaint,
  // Arceus's type follows its plate here, while its form never does: the reading DECISIONS.md 2.2 records.
  'Conditions.arceus.onType': conditions.arceus?.onType,
  // Replaced in engine/mod.ts and engine/run.ts (decisions 414 to 416); Commander's volatiles and a form's change, relied on.
  'Abilities.commander.onUpdate': abilities.commander?.onUpdate,
  'Conditions.commanding.onBeforeTurn': conditions.commanding?.onBeforeTurn,
  'Conditions.commanded.onStart': conditions.commanded?.onStart,
  'Abilities.zerotohero.onSwitchOut': abilities.zerotohero?.onSwitchOut,
  'Abilities.supremeoverlord.onStart': abilities.supremeoverlord?.onStart,
  'Abilities.supremeoverlord.onBasePower': abilities.supremeoverlord?.onBasePower,
  'Pokemon.formeChange': pokemon.formeChange,
  // Copied with changes in engine/lines.ts (decision 418); the crowning whose renamed move engine/format.ts gives its PP (decision 419).
  'Pokemon.getSmartTargets': pokemon.getSmartTargets,
  'Conditions.zacian.onBattleStart': conditions.zacian?.onBattleStart,
  'Conditions.zamazenta.onBattleStart': conditions.zamazenta?.onBattleStart,
  // Wrapped in engine/uses.ts: a critical hit is read as getDamage marks it on the target, recoil as applyRecoilDamage deals it (decisions 428 and 430).
  'BattleActions.getDamage': actions.getDamage,
  'BattleActions.applyRecoilDamage': actions.applyRecoilDamage,
  // Mega Evolution, Ultra Burst and Dynamax once a fight for each Pokémon (engine/mega.ts, engine/dynamax.ts, decisions 559 to 567):
  // replaced, wrapped, mirrored or relied on as they are.
  'Side.canDynamaxNow': side.canDynamaxNow,
  'Pokemon.getDynamaxRequest': pokemon.getDynamaxRequest,
  'Pokemon.getMoveRequestData': pokemon.getMoveRequestData,
  'Pokemon.maxMoveDisabled': pokemon.maxMoveDisabled,
  'Pokemon.getUndynamaxedHP': pokemon.getUndynamaxedHP,
  'Pokemon.removeVolatile': pokemon.removeVolatile,
  'Battle.endTurn': battle.endTurn,
  'BattleActions.runMegaEvo': actions.runMegaEvo,
  'BattleActions.canMegaEvo': actions.canMegaEvo,
  'BattleActions.canUltraBurst': actions.canUltraBurst,
  'BattleActions.getMaxMove': actions.getMaxMove,
  'Conditions.dynamax.onStart': conditions.dynamax?.onStart,
  'Conditions.dynamax.onResidual': conditions.dynamax?.onResidual,
  'Conditions.dynamax.onEnd': conditions.dynamax?.onEnd,
  // Read by the build of the game data: a form's moves are those of the engine's own chain (scripts/data/lib/build.ts).
  'SpeciesDex.getFullLearnset': (Object.getPrototypeOf(Dex.species) as Record<string, unknown>).getFullLearnset,
  'SpeciesDex.learnsetParent': (Object.getPrototypeOf(Dex.species) as Record<string, unknown>).learnsetParent,
}

// Fingerprints taken on @pkmn/sim 0.10.12. After an engine upgrade: read each changed function,
// adjust the adapter where it matters, then paste the new values from the test's failure output.
const EXPECTED: Record<string, string> = {
  'Abilities.commander.onUpdate': '8d83e60b45042b6c',
  'Abilities.illusion.onBeforeSwitchIn': '41f92a2c4fc58d9b',
  'Abilities.illusion.onDamagingHit': '08c52952b17be927',
  'Abilities.illusion.onEnd': 'd52dc6046177bdda',
  'Abilities.illusion.onFaint': 'ede7f3b2d49ea216',
  'Abilities.imposter.onSwitchIn': '0af17553f2579ca7',
  'Abilities.supremeoverlord.onBasePower': '5c3c57086aacc4c2',
  'Abilities.supremeoverlord.onStart': '89c5291a221c373f',
  'Abilities.zerotohero.onSwitchOut': '700e6b529b823f76',
  'Battle.calculatePP': 'f32485868c333ab1',
  'Battle.checkWin': 'b678c51d7c2dc7de',
  'Battle.commitChoices': '06e925ac8da3660e',
  'Battle.endTurn': '4e2a0a7966baa65a',
  'Battle.getActionSpeed': '048c0f5de61c1eae',
  'Battle.getRandomTarget': 'b5e72cb71d8faf27',
  'Battle.getTarget': 'b47e6c4618afa816',
  'Battle.resolveFaints': 'f496e779c6648939',
  'Battle.runAction': 'd8e8e2fc15c55f1f',
  'Battle.start': 'ab350de0014c81d5',
  'Battle.swapPosition': '7dc17c98494038c0',
  'Battle.validTargetLoc': 'a7e94768525faac9',
  'BattleActions.applyRecoilDamage': '3ea6d22fce876113',
  'BattleActions.canMegaEvo': '45b08abc251f05c1',
  'BattleActions.canUltraBurst': '6e766916baa75dc0',
  'BattleActions.getDamage': '8872bf9a8239f912',
  'BattleActions.getMaxMove': 'fdad9c0fbf92c351',
  'BattleActions.hitStepMoveHitLoop': 'e3ee4480c8c1e73f',
  'BattleActions.runMegaEvo': '3bdbdfbfb2df7f81',
  'BattleActions.runMove': '827be893a3fd9237',
  'BattleActions.switchIn': 'dc716bf072e26a81',
  'BattleActions.trySpreadMoveHit': '2b85b854a198b9c9',
  'BattleActions.useMoveInner': 'c5653d69f80ebdd3',
  'BattleQueue.resolveAction': '16a70b9cf47d6b75',
  'Conditions.arceus.onType': '30778ccd0dadfd8f',
  'Conditions.commanded.onStart': '27cc496902399cf2',
  'Conditions.commanding.onBeforeTurn': 'b4b1ca14339d4fe2',
  'Conditions.dynamax.onEnd': '4991b609df5c32d4',
  'Conditions.dynamax.onResidual': '35c8be2cd88202fd',
  'Conditions.dynamax.onStart': '61923ed28be10aee',
  'Conditions.futuremove.onEnd': '5c11653baa30afb3',
  'Conditions.zacian.onBattleStart': '7209d488577b7025',
  'Conditions.zamazenta.onBattleStart': '794c5b201cc65a28',
  'Moves.allyswitch.onHit': '2c4ce27f390f1124',
  'Moves.revivalblessing.onTryHit': 'a0b2f1c4609c732b',
  'Moves.sketch.onHit': 'cceee2e6ebb90d5d',
  'Pokemon.adjacentFoes': '233f5744f4510a8b',
  'Pokemon.clearVolatile': 'a3a6367407d181ea',
  'Pokemon.faint': '969b8ed8d05f9fd9',
  'Pokemon.formeChange': '685ebea98f51b47a',
  'Pokemon.getAtLoc': '59417526a53c1072',
  'Pokemon.getDynamaxRequest': '9085e96c2aa4f6b5',
  'Pokemon.getLocOf': '331f7dbaa437b696',
  'Pokemon.getLockedMove': 'f3d326cf6270cb9d',
  'Pokemon.getMoveRequestData': '001da2d6502be24f',
  'Pokemon.getMoveTargets': 'f110514c5f222d16',
  'Pokemon.getMoves': '98c25f97b2cd8876',
  'Pokemon.getSmartTargets': 'e3f9c7515c665dba',
  'Pokemon.getUndynamaxedHP': '10fb80027463c314',
  'Pokemon.isAdjacent': '30724aec60d5a684',
  'Pokemon.maxMoveDisabled': '538a587960f1090b',
  'Pokemon.moveUsed': '61849edf5a2f462b',
  'Pokemon.removeVolatile': 'd2c46fada3bfcf31',
  'Pokemon.setStatus': 'd279a28637c0ca7d',
  'Pokemon.toString': 'd98009baabf29712',
  'Side.canDynamaxNow': '8e99b85f11e30f22',
  'Side.chooseMove': '06559096e1370f97',
  'Side.choosePass': '07e18a7e5d195c16',
  'Side.getChoiceIndex': 'bea2a4b69d8d2d44',
  'Side.isChoiceDone': 'f5e48c27a1900fe9',
  'SpeciesDex.getFullLearnset': 'b896161d44898943',
  'SpeciesDex.learnsetParent': 'ecd9385e2aad14a6',
}

it('the engine code the adapter depends on is the code it was written against', () => {
  const actual = Object.fromEntries(Object.entries(WATCHED).map(([name, value]) => [name, fingerprint(value)]))
  expect(actual).toEqual(EXPECTED)
})

it('names its classes as the adapter gives them back, for a kept battle to be read (engine/names.ts)', () => {
  // Read before any Denborn battle is made in this file: these are the names in the engine's own source.
  expect(engineClassNames(probe).map(([constructor, name]) => [(constructor as { name: string }).name, name])).toEqual(
    ['Battle', 'Field', 'Side', 'Pokemon', 'Condition', 'Ability', 'Item', 'DataMove', 'Species'].map((name) => [name, name]),
  )
})
