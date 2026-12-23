import { expect, test } from 'vitest'
import { isWide } from './tcg'

test('les cartes horizontales photographiées debout sont reconnues', () => {
  expect(isWide(77, [{ name: 'CardCategory', value: 'Site' }])).toBe(true)
  expect(isWide(89, [{ name: 'Card Type', value: 'Battlefield' }])).toBe(true)
  // Déjà à l'horizontale (Lorcana, Star Wars) ou carte normale : rien à redresser
  expect(isWide(71, [{ name: 'CardType', value: 'Location' }])).toBe(false)
  expect(isWide(77, [{ name: 'CardCategory', value: 'Spell' }])).toBe(false)
})
