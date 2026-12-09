/**
 * How a game master chose a campaign's playable Pokémon (decision 577): the
 * filters set, and the handpick made among what they leave. It is the
 * editor's memory, kept with the campaign so that it opens as it was left.
 * The rules keep the species themselves: players are told those, never this.
 */
import { z } from 'zod'
import { dataId, whole } from './common.ts'

export const choiceFilters = z.object({
  /** The generations kept; none listed keeps every one. */
  generations: z.array(whole(1, 99)).max(99),
  /** `first`: has not evolved from another playable Pokémon. `final`: evolves into no other. */
  stage: z.enum(['any', 'first', 'final']),
  legendary: z.enum(['any', 'only', 'without']),
  /** The six base stats added up, against a number. */
  statTotal: z.object({ side: z.enum(['atMost', 'atLeast']), total: whole(0, 9999) }).optional(),
  /** The types kept, a Pokémon of any of them passing; none listed keeps every one. */
  types: z.array(dataId).max(40),
})

export type ChoiceFilters = z.infer<typeof choiceFilters>

export const speciesChoice = z.object({
  filters: choiceFilters,
  /** The Pokémon picked by hand among those the filters leave; absent when all of them are kept. */
  handpick: z.array(dataId).max(2000).optional(),
})

export type SpeciesChoice = z.infer<typeof speciesChoice>
