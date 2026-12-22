import assert from 'node:assert/strict'
import { alike, numberCode, printedTotal, sameNumber, rankCards, findSet, rankSealed, setsToTry } from '../src/lib/identify.ts'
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
// 12 propositions au plus
const many = Array.from({ length: 20 }, (_, i) => c('m' + i, 'Évoli', String(i + 1)))
assert.equal(rankCards({ kind: 'card', game: 'pokemon', name: 'Evoli', confidence: 0.9 }, many as any).top.length, 12)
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
// 22/12 : une lettre mal lue ne perd plus la carte, et le numéro dit l'extension
assert.ok(alike('Dracaufeu-cx', 'Dracaufeu-ex') > 0.8); assert.ok(alike('Pikachu', 'Ronflex') < 0.4); assert.equal(alike('', 'x'), 0)
assert.ok(sameNumber('LOB-FR001', 'LOB-EN001')); assert.ok(sameNumber('LOB-FR001', 'LOB-001')); assert.ok(!sameNumber('LOB-FR001', 'LOB-EN010'))
assert.ok(!sameNumber('UE27BT/UMA-1-001', 'UE27BT/UMA-1-002')); assert.ok(sameNumber('0353', '353')); assert.ok(sameNumber('TG05/TG30', 'TG05'))
assert.equal(numberCode('OP05-119'), 'OP05'); assert.equal(numberCode('UE27BT/UMA-1-001'), 'UE27BT'); assert.equal(numberCode('199/165'), null); assert.equal(numberCode('TG05/TG30'), null)
const op = [{ id: '1', name: 'OP05: Awakening Release Event Cards', code: 'OP05 RE' }, { id: '2', name: 'OP05: Awakening of the New Era', code: 'OP05' }, { id: '3', name: 'ST-10: Starter Deck 10', code: 'ST-10' }, { id: '4', name: 'One Piece Promotion Cards', code: '' }]
assert.ok(setsToTry({ kind: 'card', game: 'onepiece', number: 'OP05-119', confidence: 1 }, op).some(x => x.id === '2'))
assert.equal(setsToTry({ kind: 'card', game: 'onepiece', number: 'ST10-001', confidence: 1 }, op)[0].id, '3')
assert.equal(setsToTry({ kind: 'card', game: 'onepiece', number: 'P-001', confidence: 1 }, op)[0].id, '4')
// même numéro, illustration alternative ou non : l'IA le dit, la bonne passe devant
const alt = [c('n', 'Son Goku - FB09-025', 'FB09-025'), c('aa', 'Son Goku - FB09-025 (Alternate Art)', 'FB09-025')]
assert.equal(rankCards({ kind: 'card', game: 'dbfw', name: 'Son Goku', number: 'FB09-025', special: false, confidence: 0.9 }, alt as any).sure?.id, 'n')
assert.equal(rankCards({ kind: 'card', game: 'dbfw', name: 'Son Goku', number: 'FB09-025', special: true, confidence: 0.9 }, alt as any).sure?.id, 'aa')
assert.equal(rankCards({ kind: 'card', game: 'dbfw', name: 'Son Goku', number: 'FB09-025', confidence: 0.9 }, alt as any).sure, null)
const zoro = [c('n', 'Roronoa Zoro (001)', 'OP01-001'), c('p', 'Roronoa Zoro (001) (Parallel)', 'OP01-001')]
assert.equal(rankCards({ kind: 'card', game: 'onepiece', name: 'Roronoa Zoro', number: 'OP01-001', special: false, confidence: 0.9 }, zoro as any).sure?.id, 'n')
assert.ok(sameNumber('EX12-047', 'EX12-047 SR'))
console.log('identify OK')
