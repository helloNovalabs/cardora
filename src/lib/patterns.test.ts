import { expect, it } from 'vitest'
import { patterns } from './eyeClient'
import type { Card } from './types'

const c = (id: string, name: string, number = '025/165') => ({ key: 'pokemonjp:' + id, game: 'pokemonjp', id, setId: '23599', name, number }) as Card
const set = [c('1', 'Pikachu - 025/165'), c('2', 'Pikachu - 025/165 (Poke Ball Pattern)'), c('3', 'Pikachu - 025/165 (Master Ball Pattern)'), c('4', 'Pikachu - 173/165', '173/165'), c('5', 'Raichu', '026/165')]

it('propose toutes les versions à motif, celle qui a été vue d’abord', () => {
  expect(patterns(set[1], set).map(x => x.id)).toEqual(['2', '1', '3'])
  expect(patterns(set[0], set).map(x => x.id)).toEqual(['1', '2', '3'])
})
it('ne demande rien pour une carte sans motif', () => {
  expect(patterns(set[3], set)).toEqual([set[3]])
  expect(patterns(set[4], set)).toEqual([set[4]])
})
