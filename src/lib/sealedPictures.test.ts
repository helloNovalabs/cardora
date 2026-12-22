import { expect, it } from 'vitest'
import { sealedPictures } from './tcg'

const run = (names: [string, string][], found = {}) => {
  const l = names.map(([name, image], id) => ({ id, name, image }))
  sealedPictures(l, found)
  return l.map(x => x.image)
}

it('une caisse montre sa boîte, un lot son booster', () => {
  expect(run([['Dawn Booster Box', 'box'], ['Dawn Booster Pack', 'pack'], ['Dawn Booster Box Case', ''], ['Dawn Booster Case', ''], ['Dawn Booster Pack Art Bundle [Set of 4]', ''], ['Dawn Sleeved Booster Pack Case', ''], ['Dawn Booster Box (2nd Edition)', '']]))
    .toEqual(['box', 'pack', 'box', 'box', 'pack', 'pack', 'box'])
})
it("jamais la photo d'une autre variante", () => {
  expect(run([['UFO Blister Pack [UFO]', 'ufo'], ['UFO Blister Pack [Wakinyan]', ''], ['Dawn Booster Box', 'b'], ['Dawn Booster Pack', '']])).toEqual(['ufo', '', 'b', ''])
  expect(run([['Triple Tin [Tyranitar]', 't'], ['Triple Tin Case', '']])).toEqual(['t', 't'])
})
it('la photo du catalogue passe avant celle retrouvée', () => {
  expect(run([['A', 'cat'], ['B', '']], { 0: 'x', 1: 'y' })).toEqual(['cat', 'y'])
  expect(run([['A', '']], { 0: 12 })[0]).toContain('/12_400w.jpg')
})
