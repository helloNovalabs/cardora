import { expect, it } from 'vitest'
import { findSet } from '../components/SealedInfo'
import type { SetInfo } from './types'

const set = (id: string, name: string) => ({ id, name, total: 0 }) as SetInfo
const list = [set('sv08.5', 'Prismatic Evolutions'), set('gv', 'The Glorious Victors'), set('a', 'Promo'), set('b', 'P2: Promo')]
it('retrouve l’extension d’un produit scellé, même écrite autrement', () => {
  expect(findSet(list, 'Prismatic Evolutions')?.id).toBe('sv08.5')
  expect(findSet(list, 'SV: Prismatic Evolutions')?.id).toBe('sv08.5')
  expect(findSet(list, 'Les Glorieux Vainqueurs', undefined, n => (n === 'The Glorious Victors' ? 'Les Glorieux Vainqueurs' : n))?.id).toBe('gv')
})
it('ne devine pas : inconnue ou deux candidates, rien', () => {
  expect(findSet(list, 'Autre chose')).toBeUndefined()
  expect(findSet(list, 'P9: Promo')).toBeUndefined()
  expect(findSet(list, '')).toBeUndefined()
})
