import assert from 'node:assert/strict'
import { printedTotal, sameNumber, rankCards, findSet, rankSealed } from '../src/lib/identify.ts'
const c = (id: string, name: string, number: string, setId = 's', setName = '151') => ({ key: 'pokemon:' + id, game: 'pokemon', id, setId, setName, number, name, image: '' })
assert.ok(sameNumber('004/165', '4'))
assert.ok(sameNumber('op05-119', 'OP05-119'))
assert.ok(!sameNumber('199/165', '19'))
assert.ok(!sameNumber(undefined, '4'))
const list = [c('a', 'Dracaufeu', '4'), c('b', 'Dracaufeu ex', '199', 's', '151'), c('c', 'Dracaufeu ex', '223', 's2', 'Flammes Obsidiennes')]
const r = rankCards({ kind: 'card', game: 'pokemon', name: 'Dracaufeu ex', number: '199/165', setName: '151', confidence: 0.9 }, list as any)
assert.equal(r.sure?.id, 'b')
assert.equal(r.top[0].id, 'b')
// confiance faible → pas « sûr », mais toujours en tête
const low = rankCards({ kind: 'card', game: 'pokemon', name: 'Dracaufeu ex', number: '199/165', confidence: 0.4 }, list as any)
assert.equal(low.sure, null); assert.equal(low.top[0].id, 'b')
// deux cartes avec le même numéro dans deux extensions et pas d'extension lue → pas « sûr »
const twin = [c('x', 'Pikachu', '25', 's1', 'A'), c('y', 'Pikachu', '25', 's2', 'B')]
assert.equal(rankCards({ kind: 'card', game: 'pokemon', name: 'Pikachu', number: '25', confidence: 0.95 }, twin as any).sure, null)
// … sauf si le total imprimé (« 25/165 ») désigne une seule extension
assert.equal(rankCards({ kind: 'card', game: 'pokemon', name: 'Pikachu', number: '25/165', confidence: 0.95 }, twin as any, new Map([['s1', 102], ['s2', 165]])).sure?.id, 'y')
assert.equal(printedTotal('199/165'), 165); assert.equal(printedTotal('OP05-119'), null); assert.equal(printedTotal('TG05/TG30'), null)
// 6 propositions au plus
const many = Array.from({ length: 10 }, (_, i) => c('m' + i, 'Évoli', String(i + 1)))
assert.equal(rankCards({ kind: 'card', game: 'pokemon', name: 'Evoli', confidence: 0.9 }, many as any).top.length, 6)
// extension : par code, puis par nom, puis par nom anglais
const sets = [{ id: '1', name: 'SV: Prismatic Evolutions', code: 'PRE' }, { id: '2', name: 'SV: Scarlet & Violet 151', code: 'MEW' }]
assert.equal(findSet({ kind: 'sealed', game: 'pokemon', setCode: 'mew', confidence: 1 }, sets)?.id, '2')
assert.equal(findSet({ kind: 'sealed', game: 'pokemon', setName: 'Évolutions Prismatiques', confidence: 1 }, sets, 'Prismatic Evolutions')?.id, '1')
assert.equal(findSet({ kind: 'sealed', game: 'pokemon', setName: 'Inconnue', confidence: 1 }, sets), null)
// scellé : le bon type d'abord, jamais de « case »
const items = [
  { id: 1, name: 'Prismatic Evolutions Booster Pack', image: 'a', price: null, src: '3/1/1' },
  { id: 2, name: 'Prismatic Evolutions Elite Trainer Box', image: 'b', price: null, src: '3/1/2' },
  { id: 3, name: 'Prismatic Evolutions Elite Trainer Box Case', image: 'c', price: null, src: '3/1/3' },
]
const s = rankSealed({ kind: 'sealed', game: 'pokemon', productType: 'etb', confidence: 0.9 }, items)
assert.equal(s[0].id, 2); assert.ok(!s.some(x => x.id === 3))
console.log('identify OK')
