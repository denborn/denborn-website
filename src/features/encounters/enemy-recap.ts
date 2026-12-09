/**
 * What the Pokédex's top screen shows of an enemy being made (decision 582):
 * the screen a character's creation has, with the enemy's own level and the
 * encounter it is of where a character's campaign is named. An enemy has no
 * roleplay attributes and no EXP: its class, how it starts a fight and what
 * happens to it at 0 HP are shown in their place. Pure.
 */
import type { DataPack } from '../../data/types.ts'
import { computeStats } from '../../game-rules/stats.ts'
import { tvOf } from '../../game-rules/training.ts'
import type { CampaignRules } from '../../shared/schema/rules.ts'
import { draftPokemon } from '../creation/draft.ts'
import { type Recap, trainedProfile } from '../creation/recap.ts'
import type { EnemyDraft } from './encounter-draft.ts'

export function recapOfEnemy(enemy: EnemyDraft, encounter: string, rules: CampaignRules, pack: DataPack): Recap {
  const { build } = enemy
  const species = draftPokemon(build, pack)
  const nature = rules.natures === 'chosen' && build.nature ? pack.natures[build.nature] : undefined
  return {
    campaign: encounter.trim() === '' ? undefined : encounter.trim(),
    level: enemy.level,
    exp: undefined,
    species,
    nickname: build.nickname,
    gender: species ? build.gender : undefined,
    ability: species ? build.ability : undefined,
    nature,
    neutral: rules.natures === 'neutral',
    held: species ? { item: build.heldItem } : undefined,
    attributes: undefined,
    enemy: { mobClass: enemy.class, start: enemy.start, agony: enemy.agony },
    profile: species && {
      base: species.baseStats,
      trained: trainedProfile(species.baseStats, tvOf(build), nature ?? {}),
      stats: computeStats({ baseStats: species.baseStats, fixedHp: species.maxHp, ivs: build.ivs, evs: build.evs, level: enemy.level, nature: nature ?? {} }),
    },
  }
}
