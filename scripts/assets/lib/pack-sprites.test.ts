import { describe, expect, it } from 'vitest'
import { picturesFor, sectionsOf, sweetsOf } from './pack-sprites.ts'

/** A made-up Essentials: "VANE" names its first form, then two looks by a Sweet each. */
const pokemon = '[VANE]\nName = Vane\nFormName = Plain Cream\n'
const forms = '[VANE,2]\nFormName = Gold Cream\n[VANE,3]\nPokedex = x\n'
const formHandlers = 'MultipleForms.register(:MILCERY, {\n  "getForm" => proc { |pkmn|\n    sweets = [:LEAFSWEET, :STONESWEET]\n  }\n})'
const essentials = { 'v1': { pokemon, forms, formHandlers } }
const need = (file: string) => ({ file, num: 1, species: 'vane', forme: 'look', female: false })

describe("Alcremie's looks in the pack (decision 427)", () => {
  it("reads the Sweets in the order Essentials' script numbers them", () => {
    expect(sweetsOf(formHandlers)).toEqual(['LEAFSWEET', 'STONESWEET'])
    expect(sweetsOf('nothing')).toEqual([])
  })

  it('takes a look whose cream Essentials names and whose Sweet is at its place', () => {
    const table = { 'vane-goldcream-stonesweet': { essentials: 'v1', name: 'VANE', form: 3, formName: 'Gold Cream', sweet: 'STONESWEET', picture: 'VANE_3' } }
    const found = picturesFor([need('vane-goldcream-stonesweet')], table, essentials)
    expect(found.problems).toEqual([])
    expect(found.pictures.get('vane-goldcream-stonesweet')?.picture).toBe('VANE_3')
  })

  it('stops on a look numbered for another Sweet, or on a Sweet the script does not have', () => {
    const wrongPlace = { 'vane-goldcream-leafsweet': { essentials: 'v1', name: 'VANE', form: 3, formName: 'Gold Cream', sweet: 'LEAFSWEET', picture: 'VANE_3' } }
    expect(picturesFor([need('vane-goldcream-leafsweet')], wrongPlace, essentials).problems).toHaveLength(1)
    const unknown = { 'vane-goldcream-mudsweet': { essentials: 'v1', name: 'VANE', form: 2, formName: 'Gold Cream', sweet: 'MUDSWEET', picture: 'VANE_2' } }
    expect(picturesFor([need('vane-goldcream-mudsweet')], unknown, essentials).problems.length).toBeGreaterThan(0)
  })
})

describe('a Gigantamax picture of the pack (decision 559)', () => {
  const gmax = sectionsOf('# header\n[VANE,3]\nBackSprite = 3,46\n[OTHER,1]\nFrontSprite = 0,1\n')

  it("is named by the plugin's own Gigantamax metrics, not by Essentials", () => {
    const table = { 'vane-gmax': { essentials: 'v1', name: 'VANE', form: 3, formName: '', picture: 'VANE_3', gmax: true as const } }
    const found = picturesFor([need('vane-gmax')], table, essentials, gmax)
    expect(found.problems).toEqual([])
    expect(found.pictures.get('vane-gmax')?.picture).toBe('VANE_3')
  })

  it('stops on a form the metrics do not name, or a picture that is not the pack\'s name for it', () => {
    const unnamed = { 'vane-gmax': { essentials: 'v1', name: 'VANE', form: 4, formName: '', picture: 'VANE_4', gmax: true as const } }
    expect(picturesFor([need('vane-gmax')], unnamed, essentials, gmax).problems).toHaveLength(1)
    const misnamed = { 'vane-gmax': { essentials: 'v1', name: 'VANE', form: 3, formName: '', picture: 'VANE_2', gmax: true as const } }
    expect(picturesFor([need('vane-gmax')], misnamed, essentials, gmax).problems).toHaveLength(1)
  })
})
