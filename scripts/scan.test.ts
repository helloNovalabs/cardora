// À lancer avec : node --import ./scripts/ts.mjs scripts/scan.test.ts
import assert from 'node:assert/strict'
import { parseDeals, parsePage, parseScan, readPrice } from '../api/scan.ts'
// JSON propre
assert.deepEqual(parseScan('{"kind":"card","game":"pokemon","name":"Dracaufeu ex","number":"199/165","set_name":"151","set_code":"MEW","lang":"fr","confidence":0.92}'),
  { kind: 'card', game: 'pokemon', name: 'Dracaufeu ex', number: '199/165', setName: '151', setCode: 'MEW', lang: 'fr', confidence: 0.92 })
// texte et balises autour du JSON
assert.equal(parseScan('Voici :\n```json\n{"kind":"sealed","game":"pokemon","product_type":"etb","set_name":"Évolutions Prismatiques","confidence":0.8}\n```')?.productType, 'etb')
// jeu inconnu → 'autre' ; confiance hors bornes → ramenée entre 0 et 1
assert.equal(parseScan('{"kind":"card","game":"tarot","name":"Le Fou","confidence":3}')?.game, 'autre')
// 22/12 : tous les jeux de l'appli sont acceptés, plus seulement 5
for (const g of ['digimon', 'dbfw', 'swu', 'riftbound', 'gundam', 'fab', 'unionarena']) assert.equal(parseScan(`{"kind":"card","game":"${g}","name":"X","confidence":1}`)?.game, g)
assert.equal(parseScan('{"kind":"card","game":"dbfw","name":"X","special":false,"confidence":1}')?.special, false)
assert.equal(parseScan('{"kind":"card","game":"dbfw","name":"X","special":"","confidence":1}')?.special, undefined)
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

// 22/12 : le premier modèle saturé, le deuxième répond ; un seul scan compté, rien de rendu
{
  process.env.SUPABASE_SECRET_KEY = 'essai'; process.env.GEMINI_API_KEY = 'essai'
  const { POST } = await import('../api/scan.ts')
  const asked: string[] = [], real = globalThis.fetch
  const play = async (answers: (string | number)[]) => {
    asked.length = 0
    let i = 0
    globalThis.fetch = (async (u: string | URL | Request) => {
      const url = String(u)
      if (url.includes('/auth/')) return Response.json({ id: 'moi' })
      if (url.includes('take_scan')) return Response.json(29)
      if (url.includes('give_back')) { asked.push('rendu'); return Response.json(null) }
      asked.push(url.match(/models\/([^:]+)/)![1])
      const a = answers[i++]
      return typeof a === 'number' ? new Response('', { status: a }) : Response.json({ candidates: [{ content: { parts: [{ text: a }] } }] })
    }) as typeof fetch
    const r = await POST(new Request('https://x/api/scan', { method: 'POST', headers: { authorization: 'Bearer x' }, body: JSON.stringify({ image: 'AAAA', mode: 'card' }) }))
    return r.json()
  }
  const good = '{"kind":"card","game":"dbfw","name":"Son Goku","number":"FB09-025","confidence":0.9}', none = '{"kind":"none","confidence":0}'
  assert.equal((await play([503, good])).read.name, 'Son Goku'); assert.equal(asked.length, 2)
  assert.equal((await play([none, good])).read.name, 'Son Goku'); assert.ok(!asked.includes('rendu'))
  assert.equal((await play([none, none, good])).error, 'unreadable'); assert.equal(asked.length, 3); assert.ok(asked.includes('rendu'))
  const down = await play([503, 503, 503, 503]); assert.equal(down.error, 'source'); assert.equal(down.left, 30)
  globalThis.fetch = real
  console.log('secours : ok')
}

// 22/12 : le blister est reconnu, et la première bonne réponse gagne sans attendre les autres
{
  const { isSolid, race } = await import('../api/scan.ts')
  const b = parseScan('{"kind":"sealed","game":"pokemon","product_type":"booster","pack":"tripack","promo":"Zapdos","set_name":"Étincelles Déferlantes","set_name_en":"Surging Sparks","confidence":0.9}')
  assert.equal(b?.pack, 'tripack'); assert.equal(b?.promo, 'Zapdos'); assert.equal(b?.setNameEn, 'Surging Sparks')
  assert.equal(parseScan('{"kind":"sealed","game":"pokemon","product_type":"booster","pack":"sac","set_name":"151","confidence":0.9}')?.pack, undefined)
  // 23/12 : un booster sans son emballage n'est pas une réponse complète, un deuxième modèle regarde
assert.ok(!isSolid('{"kind":"sealed","game":"pokemon","product_type":"booster","set_name":"151","confidence":0.9}'))
assert.ok(isSolid('{"kind":"sealed","game":"pokemon","product_type":"booster","pack":"blister","set_name":"151","confidence":0.9}'))
assert.ok(isSolid('{"kind":"sealed","game":"pokemon","product_type":"etb","set_name":"151","confidence":0.9}'))
assert.ok(isSolid('{"kind":"card","game":"pokemon","name":"X","number":"1/2","confidence":0.9}')); assert.ok(!isSolid('{"kind":"card","game":"pokemon","name":"X","confidence":0.9}'))
  const o = { useful: (t: string) => t !== 'rien', solid: (t: string) => t === 'bon', every: 30, patience: 400 }
  const say = (m: Record<string, [string | null, number]>) => (k: string) => new Promise<string | null>(r => setTimeout(() => r(m[k][0]), m[k][1]))
  const at = async (m: Record<string, [string | null, number]>) => { const t = Date.now(); return [await race(Object.keys(m), say(m), o), Date.now() - t] as const }
  let [r, ms] = await at({ a: ['bon', 300], b: ['bon', 10] }); assert.equal(r, 'bon'); assert.ok(ms < 150, 'le renfort double le modèle lent')
  ;[r] = await at({ a: ['moyen', 5], b: ['bon', 5] }); assert.equal(r, 'bon')
  ;[r] = await at({ a: ['moyen', 5], b: [null, 5] }); assert.equal(r, 'moyen')
  ;[r] = await at({ a: [null, 5], b: [null, 5] }); assert.equal(r, null)
  ;[r, ms] = await at({ a: ['moyen', 5], b: ['bon', 5000] }); assert.equal(r, 'moyen'); assert.ok(ms < 700)
  console.log('course : ok')
}
