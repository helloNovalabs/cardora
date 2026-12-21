import assert from 'node:assert/strict'
import { parseDeals, parsePage, parseScan, readPrice } from '../api/scan.ts'
// JSON propre
assert.deepEqual(parseScan('{"kind":"card","game":"pokemon","name":"Dracaufeu ex","number":"199/165","set_name":"151","set_code":"MEW","lang":"fr","confidence":0.92}'),
  { kind: 'card', game: 'pokemon', name: 'Dracaufeu ex', number: '199/165', setName: '151', setCode: 'MEW', lang: 'fr', confidence: 0.92 })
// texte et balises autour du JSON
assert.equal(parseScan('Voici :\n```json\n{"kind":"sealed","game":"pokemon","product_type":"etb","set_name":"Évolutions Prismatiques","confidence":0.8}\n```')?.productType, 'etb')
// jeu inconnu → 'autre' ; confiance hors bornes → ramenée entre 0 et 1
assert.equal(parseScan('{"kind":"card","game":"digimon","name":"Agumon","confidence":3}')?.game, 'autre')
assert.equal(parseScan('{"kind":"card","game":"digimon","name":"Agumon","confidence":3}')?.confidence, 1)
// type de produit inconnu → absent
assert.equal(parseScan('{"kind":"sealed","game":"pokemon","product_type":"poster","set_name":"151","confidence":0.5}')?.productType, undefined)
// champs vides ou nuls ignorés
assert.equal(parseScan('{"kind":"card","game":"pokemon","name":"Pikachu","number":"","set_code":null,"confidence":0.7}')?.number, undefined)
// illisible
assert.equal(parseScan('pas de json'), null)
assert.equal(parseScan('{"kind":"card","game":"pokemon","confidence":0.9}'), null) // carte sans nom ni numéro
assert.equal(parseScan('{"kind":"sealed","game":"pokemon","confidence":0.9}'), null) // scellé sans extension ni type
assert.equal(parseScan('{"kind":"nothing","confidence":0}'), null)
assert.equal(parseScan('{"kind":"card", cassé'), null)
// page de classeur : remise dans l'ordre (rangées puis colonnes), illisible gardée à sa place
const at = (t: number, l: number) => [t, l, t + 300, l + 300]
const page = parsePage(JSON.stringify({ cards: [
  { box_2d: at(345, 10), game: 'pokemon', name: 'C', number: '3', confidence: 0.9 },
  { box_2d: at(20, 340), game: 'pokemon', name: 'B', number: '2', confidence: 0.9 },
  { box_2d: at(30, 5), game: 'pokemon', name: 'A', number: '1', confidence: 0.9 },
  { box_2d: at(340, 340), name: '', number: '', confidence: 0 },
] }))
assert.deepEqual(page.map(c => c.read?.name ?? null), ['A', 'B', 'C', null])
assert.deepEqual(Object.fromEntries(Object.entries(page[0].box!).map(([k, v]) => [k, +v.toFixed(4)])), { x: 0.005, y: 0.03, w: 0.3, h: 0.3 })
// liste sans objet autour, place absurde ignorée, 12 cartes au plus
assert.equal(parsePage('[{"name":"A","confidence":1,"box_2d":[5,5,5,5]}]')[0].box, undefined)
assert.equal(parsePage(JSON.stringify({ cards: Array.from({ length: 20 }, () => ({ name: 'A', confidence: 1 })) })).length, 12)
// rien de lisible : vide (le scan est rendu)
assert.deepEqual(parsePage('{"cards":[]}'), [])
assert.deepEqual(parsePage('{"cards":[{"box_2d":[0,0,300,300],"name":""}]}'), [])
assert.deepEqual(parsePage('pas de json'), [])
console.log('scan OK')

// annonces : prix à la française, lot sans carte, sans prix = ignorée
assert.equal(readPrice('1 250,50 €'), 1250.5)
assert.equal(readPrice('Gratuit'), 0)
assert.equal(readPrice(12), 12)
const ads = parseDeals(JSON.stringify({ deals: [
  { title: 'Dracaufeu ex 199/165', price: '85 €', lot: false, kind: 'card', game: 'pokemon', name: 'Dracaufeu-ex', number: '199/165', confidence: 0.9 },
  { title: 'Lot 200 cartes', price: 30, lot: true, kind: 'none' },
  { title: 'Sans prix', price: '' },
  { title: 'Classeur vide', price: 5, kind: 'none', confidence: 0 },
] }))
assert.equal(ads.length, 3)
assert.equal(ads[0].price, 85)
assert.equal(ads[0].read?.number, '199/165')
assert.equal(ads[1].lot, true)
assert.equal(ads[1].read, null)
assert.equal(ads[2].read, null)
assert.deepEqual(parseDeals('rien'), [])
console.log('annonces : ok')
