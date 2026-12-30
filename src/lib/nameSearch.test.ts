import { expect, it } from 'vitest'
import { loose, splitQuery } from './nameSearch'

it('sépare le nom et le numéro', () => {
  expect(splitQuery('Dracaufeu ex 199')).toEqual({ name: 'Dracaufeu ex', number: '199' })
  expect(splitQuery('pikachu n° 025')).toEqual({ name: 'pikachu', number: '025' })
  expect(splitQuery('199/165')).toEqual({ name: '', number: '199', of: 165 })
  expect(splitQuery('Évoli TG11/TG30')).toEqual({ name: 'Évoli', number: 'TG11' })
  expect(splitQuery('dragon blanc LOB-001')).toEqual({ name: 'dragon blanc', number: 'LOB-001' })
  expect(splitQuery('Porygon2')).toEqual({ name: 'Porygon2' })
  expect(splitQuery('Mewtwo')).toEqual({ name: 'Mewtwo' })
})
it('compare sans accents ni tirets', () => { expect(loose('Évoli-ex')).toBe('evoli ex') })
