import { describe, expect, it } from 'vitest'
import { picturesFor, sweetsOf } from './pack-sprites.ts'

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
