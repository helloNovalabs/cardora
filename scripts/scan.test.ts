import assert from 'node:assert/strict'
import { parseScan } from '../api/scan.ts'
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
console.log('scan OK')
