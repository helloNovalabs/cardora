import { describe, expect, it } from 'vitest'
import { onlyFr } from './frNames'
import type { Card } from './types'

const card = (id: string, notFr = false) => ({ key: `magic:${id}`, game: 'magic', id, name: id, ...(notFr ? { extra: { notFr: '1' } } : {}) }) as unknown as Card
describe('Magic en français', () => {
  const list = [card('a'), card('b'), card('c', true), card('d', true)]
  it('retire les versions jamais sorties en français, sauf celles qu’on possède', () => {
    expect(onlyFr(list, () => false).map(c => c.id)).toEqual(['a', 'b'])
    expect(onlyFr(list, c => c.id === 'd').map(c => c.id)).toEqual(['a', 'b', 'd'])
  })
  it('montre tout quand la liste française est trop incomplète', () => {
    expect(onlyFr([card('a'), card('c', true), card('d', true)], () => false)).toHaveLength(3)
  })
})
