/**
 * Where and when a new encounter is fought (decisions 246, 275 and 523): the forest at noon, under no weather of its own.
 * A scene's place and weather are drawn by the 2.5D scene (src/scene3d/); its weather may change the fight (decision 521).
 */
import type { BattleScene } from '../shared/schema/encounter.ts'

/** The hour a new encounter is fought at: the middle of the day. */
export const DEFAULT_HOUR = 12

/** The scene of an encounter that names none. */
export const DEFAULT_SCENE: BattleScene = { background: 'forest', hour: DEFAULT_HOUR }
