/**
 * The cutscenes a campaign may have (decisions 573, 574 and 586): the panels
 * of Black 2 and White 2's Pokéwood cutscenes that show no person, and nine
 * that show a silhouette, a statue, a hand or a crowd, cut from the
 * sheet the owner supplied by `scripts/assets/cut-campaign-cutscenes.ts` into
 * one picture the repository keeps. Each panel is in a cell of its own, at
 * the cell's top left corner, the cells in rows of `columns`, in the order of
 * the list; the sheet's ground is nothing. A panel is `width` by `height`
 * pixels of the games' own.
 *
 * A panel was drawn for a place on the games' screen (decision 585): its
 * sides that lay on the screen's edge are straight and have no black border,
 * the others have one. `sits` says which edge or corner that is; the cutting
 * script checks it against the picture. A panel with one such side lay
 * somewhere along that edge, the sheet does not say where.
 *
 * An id is a panel's number on the sheet, read row by row. It is kept by
 * campaigns and travels in their links: it is never given to another panel,
 * and a panel taken out leaves its id unused. A new one is added at the end.
 */
export const SCREEN_SIDES = ['left', 'right', 'top', 'bottom'] as const
export type ScreenSide = (typeof SCREEN_SIDES)[number]

/** An edge of the screen, or a corner of it: where a panel sits. */
export type ScreenPlace = ScreenSide | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

/** The sides of the screen a place lies on: two for a corner, one for an edge. */
export function sidesOf(place: ScreenPlace): ScreenSide[] {
  return SCREEN_SIDES.filter((side) => place.split('-').includes(side))
}

export interface Cutscene {
  id: string
  sits: ScreenPlace
  width: number
  height: number
}

export const CAMPAIGN_CUTSCENES = {
  url: '/campaign-cutscenes.png',
  /** A cell holds the widest and the tallest panel, with two pixels of nothing on its right and under it. */
  cell: { width: 226, height: 154 },
  columns: 4,
  panels: [
    { id: 'pokewood-14', sits: 'bottom-left', width: 106, height: 89 },
    { id: 'pokewood-16', sits: 'top-right', width: 136, height: 141 },
    { id: 'pokewood-19', sits: 'bottom-right', width: 130, height: 72 },
    { id: 'pokewood-20', sits: 'bottom-left', width: 106, height: 87 },
    { id: 'pokewood-22', sits: 'top-right', width: 183, height: 88 },
    { id: 'pokewood-24', sits: 'top-right', width: 183, height: 128 },
    { id: 'pokewood-28', sits: 'left', width: 78, height: 100 },
    { id: 'pokewood-30', sits: 'top-right', width: 171, height: 123 },
    { id: 'pokewood-32', sits: 'top-right', width: 171, height: 123 },
    { id: 'pokewood-35', sits: 'bottom', width: 93, height: 83 },
    { id: 'pokewood-38', sits: 'left', width: 76, height: 100 },
    { id: 'pokewood-39', sits: 'bottom-left', width: 88, height: 87 },
    { id: 'pokewood-45', sits: 'top-right', width: 107, height: 96 },
    { id: 'pokewood-50', sits: 'top-right', width: 153, height: 102 },
    { id: 'pokewood-54', sits: 'top-right', width: 172, height: 148 },
    { id: 'pokewood-56', sits: 'bottom', width: 115, height: 117 },
    { id: 'pokewood-59', sits: 'top-right', width: 140, height: 123 },
    { id: 'pokewood-60', sits: 'bottom', width: 108, height: 99 },
    { id: 'pokewood-61', sits: 'top-right', width: 163, height: 127 },
    { id: 'pokewood-63', sits: 'top-right', width: 199, height: 123 },
    { id: 'pokewood-67', sits: 'top-right', width: 224, height: 91 },
    { id: 'pokewood-70', sits: 'bottom-right', width: 118, height: 63 },
    { id: 'pokewood-73', sits: 'top-right', width: 127, height: 150 },
    { id: 'pokewood-75', sits: 'top-left', width: 87, height: 119 },
    { id: 'pokewood-76', sits: 'top-right', width: 153, height: 102 },
    { id: 'pokewood-77', sits: 'top-right', width: 140, height: 123 },
    // Brought in after the others (decision 586): a crowd's and a woman's silhouette, a girl's outline, a hand, two statues, officers.
    { id: 'pokewood-10', sits: 'bottom-right', width: 144, height: 68 },
    { id: 'pokewood-23', sits: 'top-right', width: 135, height: 144 },
    { id: 'pokewood-43', sits: 'left', width: 76, height: 105 },
    { id: 'pokewood-44', sits: 'left', width: 74, height: 107 },
    { id: 'pokewood-52', sits: 'bottom-left', width: 88, height: 147 },
    { id: 'pokewood-53', sits: 'bottom-left', width: 88, height: 152 },
    { id: 'pokewood-65', sits: 'top-right', width: 170, height: 138 },
    { id: 'pokewood-72', sits: 'top-right', width: 170, height: 138 },
    { id: 'pokewood-78', sits: 'bottom-right', width: 157, height: 70 },
  ],
} as const satisfies { url: string; cell: { width: number; height: number }; columns: number; panels: readonly Cutscene[] }

export type CutsceneId = (typeof CAMPAIGN_CUTSCENES.panels)[number]['id']

/** Where a panel is in the picture, and how large; nothing for an id this version of the app does not have. */
export function cutsceneAt(id: string | undefined): (Cutscene & { x: number; y: number }) | undefined {
  const { cell, columns, panels } = CAMPAIGN_CUTSCENES
  const at = panels.findIndex((panel) => panel.id === id)
  const panel = panels[at]
  return panel && { ...panel, x: (at % columns) * cell.width, y: Math.floor(at / columns) * cell.height }
}

/** The number a cutscene has on its sheet, which its id ends with; nothing for what is no cutscene's id. */
export function cutsceneNumber(id: string): number | undefined {
  const number = /^[a-z]+-(\d+)$/.exec(id)?.[1]
  return number === undefined ? undefined : Number(number)
}
