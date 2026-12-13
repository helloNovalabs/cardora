import { describe, expect, it } from 'vitest'
import { borrowImages, sameSetName } from './tcg'
import type { Card } from './types'

const card = (id: string, name: string, number: string, image = ''): Card =>
  ({ key: 'x:' + id, game: 'pokemonjp', id, setId: '1', setName: 'S', number, name, image })

describe('photos empruntées', () => {
  it('une variante prend la photo de la carte normale (même numéro, même nom)', () => {
    const cards = [card('2', 'Ivysaur - 002/165 (Master Ball Pattern)', '002/165')]
    borrowImages(cards, [{ id: 1, name: 'Ivysaur - 002/165', num: '002/165', img: true }])
    expect(cards[0].image).toContain('/1_400w.jpg')
  })
  it('jamais la photo d’une autre carte au même numéro', () => {
    const cards = [card('2', 'Pikachu', '025')]
    borrowImages(cards, [{ id: 1, name: 'Raichu', num: '025', img: true }])
    expect(cards[0].image).toBe('')
  })
  it('garde la photo déjà là', () => {
    const cards = [card('2', 'Pikachu', '025', 'a.jpg')]
    borrowImages(cards, [{ id: 1, name: 'Pikachu', num: '025', img: true }])
    expect(cards[0].image).toBe('a.jpg')
  })
})

describe('deux éditions de la même extension', () => {
  it('reconnaît 1re et 2e édition', () => {
    expect(sameSetName('Vermilion Bloodline (2nd Edition)', 'Vermilion Bloodline')).toBe(true)
    expect(sameSetName('World Beyond [1st Edition]', 'World Beyond [Unlimited]')).toBe(true)
  })
  it('pas deux extensions différentes', () => {
    expect(sameSetName('Eternal Echoes [Kickstarter Edition]', 'Eternal Echoes')).toBe(false)
    expect(sameSetName('Red Horizon', 'Red Horizon: Blood Omen')).toBe(false)
    expect(sameSetName('Vermilion Bloodline', 'Vermilion Bloodline')).toBe(false)
  })
})
