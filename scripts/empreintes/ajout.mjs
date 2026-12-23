// Ajoute à l'œil les cartes Pokémon du catalogue qui n'y sont pas, avec la lentille déjà apprise (rien n'est réappris).
// PW=<dossier node_modules avec playwright> node scripts/empreintes/ajout.mjs   (serveur local sur 5191)
import { createRequire } from 'module'; import fs from 'fs'; import { createHash } from 'crypto'
const { chromium } = createRequire(process.env.PW ?? import.meta.url)('playwright')
const O = new URL('../../public/empreintes/', import.meta.url).pathname, idx = JSON.parse(fs.readFileSync(O + 'index.json')), K = idx.K
// Les collections prises chez TCGplayer qui ont leurs propres cartes. Pas les réimpressions (même image, même numéro
// que la carte d'origine) ni les kits : l'œil hésiterait sur toutes les cartes courantes.
const TCG = [24461, 24163, 23306, 24382, 3150, 2782, 2555, 2364, 2148, 3087, 1694, 1692, 1427, 1401, 24938, 24451, 23323, 2205, 2214].map(g => 'tcg-' + g)
const shelves = JSON.parse(fs.readFileSync(O + 'pokemon.json')), have = new Set(shelves.flatMap(s => s.cards.map(c => (s.at ? s.id + '-' + c.split('|')[0] : c))))
const b = await chromium.launch({ channel: 'chrome' }), c = await b.newContext({ locale: 'fr-FR', serviceWorkers: 'block' })
await c.addInitScript(() => localStorage.setItem('cardora-langue', 'fr'))
// pokemon.com ne laisse pas une page lire ses images : on les fait passer par ici
await c.route('https://assets.pokemon.com/**', async r => { const x = await r.fetch({ timeout: 6000 }).catch(() => null); return x ? r.fulfill({ response: x, headers: { ...x.headers(), 'access-control-allow-origin': '*' } }) : r.abort() })
const p = await c.newPage(); p.on('console', m => /^ajout/.test(m.text()) && console.log(m.text())); await p.goto('http://localhost:5191/confidentialite', { waitUntil: 'domcontentloaded' })
const r = await p.evaluate(async ([TCG, have, K]) => {
  const m = await import('/src/lib/games.ts'), { cells, DIM } = await import('/src/lib/eye.ts'), had = new Set(have), todo = [], out = [], bad = []
  const f = new Float32Array(await (await fetch('/empreintes/lens.bin')).arrayBuffer()), mean = f.subarray(0, DIM), M = f.subarray(DIM)
  const sets = (await m.listSets('pokemon')).filter(s => !s.id.startsWith('tcg-') || TCG.includes(s.id))
  // Une demande sans réponse ne doit pas tout bloquer : 12 s au plus par extension, 60 s en tout
  const t0 = Date.now(), late = [], soon = (x, ms) => Promise.race([x, new Promise(r => setTimeout(() => r('tard'), ms))])
  const many = async (l, n, fn) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < l.length && Date.now() - t0 < 60000) await fn(l[i++]) })) }
  await many(sets, 8, async s => { const d = await soon(m.loadSet('pokemon', s.id).catch(() => null), 12000); if (!d || d === 'tard') { late.push(s.id); return } for (const c of [...(d?.cards ?? []), ...(d?.otherLang?.cards ?? [])]) if (c.image && !had.has(c.id)) todo.push([s.id, c.id, c.image]) })
  console.log('ajout : listes lues en', Math.round((Date.now() - t0) / 1000) + 's,', todo.length, 'cartes, en retard :', late.join(' ') || 'aucune')
  await many(todo, 12, async ([set, id, url]) => {
    let q; for (let k = 0; k < 3 && !q; k++) { const x = await fetch(url, { signal: AbortSignal.timeout(6000) }).catch(() => null); q = x?.ok ? await createImageBitmap(await x.blob()).catch(() => null) : null }
    if (!q || q.width > q.height * 1.1) { bad.push(id + ' ' + url); return }
    const W = 128, H = 179, g = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.fillStyle = '#777'; g.fillRect(0, 0, W, H); g.drawImage(q, 0, 0, W, H)
    const v = cells(g.getImageData(0, 0, W, H).data, W, H, { cx: W / 2, cy: H / 2, w: W, h: H, a: 0 }), e = []
    let n = 0; for (let k = 0; k < K; k++) { let x = 0; for (let j = 0; j < DIM; j++) x += M[k * DIM + j] * (v[j] * 32 - mean[j]); e.push(x); n += x * x }
    n = 1 / Math.sqrt(n); out.push([set, id, e.map(x => Math.max(-127, Math.min(127, Math.round(x * n * 127))))])
  })
  console.log('ajout : photos lues en', Math.round((Date.now() - t0) / 1000) + 's')
  return { todo: todo.length, out, bad, late }
}, [TCG, [...have], K])
await b.close()
if (r.late.length || r.out.length + r.bad.length < r.todo) { console.log('incomplet, rien écrit :', r.late, r.out.length, '/', r.todo); process.exit(1) }
const by = new Map(); for (const x of r.out) by.set(x[0], [...(by.get(x[0]) ?? []), x])
const X = []; for (const [id, l] of [...by].sort((a, b) => a[0].localeCompare(b[0]))) { l.sort((a, b) => a[1].localeCompare(b[1], 'en', { numeric: true })); shelves.push({ id, cards: l.map(x => x[1]) }); X.push(...l.map(x => Buffer.from(Int8Array.from(x[2]).buffer))) }
const bin = Buffer.concat([fs.readFileSync(O + 'pokemon.bin'), ...X])
fs.writeFileSync(O + 'pokemon.bin', bin); fs.writeFileSync(O + 'pokemon.json', JSON.stringify(shelves))
idx.games.pokemon = bin.length / K; idx.v = createHash('sha1').update(idx.v).update(bin).digest('hex').slice(0, 10); fs.writeFileSync(O + 'index.json', JSON.stringify(idx))
console.log('à ajouter', r.todo, 'ajoutées', r.out.length, 'sans photo utilisable', r.bad.length, Object.entries(r.bad.reduce((o, x) => { const k = x.split(' ')[0].replace(/-[^-]*$/, '') + ' ' + new URL(x.split(' ').pop()).host; o[k] = (o[k] ?? 0) + 1; return o }, {})).map(x => x.join(' ')).join(' | '), 'total', idx.games.pokemon, idx.v)
