// Liste toutes les cartes de chaque jeu avec le vrai code de l appli (numéro, nom, rareté, adresse de la photo), pour contrôler leur dessin.
// node docs/outils-essai/liste-cartes.mjs <dossier de sortie> [jeu…]   (LANGUE=en pour le catalogue anglais ; réponses gardées 20 heures)
import { createServer } from 'vite'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
const [out, ...only] = process.argv.slice(2)
const cache = process.env.CACHE ?? path.join(out, 'cache'); fs.mkdirSync(cache, { recursive: true })
// LANGUE=en : le catalogue complet d'une autre langue (tous les jeux, et pokemonjp / pokemonzh si on les nomme)
const LANG = process.env.LANGUE ?? 'fr', FR = LANG === 'fr'
globalThis.document = { documentElement: {}, addEventListener() {} }
const mem = new Map([['cardora-langue', LANG], ['cardora-pokemon-langue', LANG]])
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => { if (!k.startsWith('cardora-cache:')) mem.set(k, String(v)) }, removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length() { return mem.size } }
const real = fetch, fails = []
let vite
globalThis.fetch = async (u, init) => {
  u = String(u?.url ?? u)
  if (u.startsWith('/api/cm')) return (await vite.ssrLoadModule('/api/cm.ts')).GET(new Request('http://x' + u))
  if (u.startsWith('/tcg/')) { init = { headers: { 'user-agent': 'Cardora/1.0.0' } }; u = u.replace('/tcg', 'https://tcgcsv.com/tcgplayer') }
  // PRIX=1 : garde aussi le prix complet de chaque carte (champ px)
  // SANS_SECOURS=1 : les cartes sans prix du jour, pour refaire la liste (scripts/prix-secours.py)
  else if (process.env.SANS_SECOURS && u.includes('prix-secours')) return new Response('{}')
  else if (u.startsWith('/')) return new Response(fs.readFileSync('public' + u.split('?')[0]))
  else if (u.includes('api.scryfall.com')) init = { headers: { 'user-agent': 'Cardora/1.0', accept: 'application/json' } }
  const f = path.join(cache, createHash('sha1').update(u).digest('hex'))
  if (fs.existsSync(f) && Date.now() - fs.statSync(f).mtimeMs < 20 * 36e5) { const t = fs.readFileSync(f, 'utf8'); return t.startsWith('!') ? new Response('', { status: Number(t.slice(1)) }) : new Response(t) }
  for (let i = 0; ; i++) {
    try {
      const r = await real(u, { ...init, signal: AbortSignal.timeout(60000) })
      if (r.ok) { const t = await r.text(); fs.writeFileSync(f, t); return new Response(t) }
      if (r.status === 404 || r.status === 400) { fs.writeFileSync(f, '!' + r.status); return new Response('', { status: r.status }) }
      if (i >= 4) { fails.push([r.status, u]); return new Response('', { status: r.status }) }
    } catch (e) { if (i >= 4) { fails.push([String(e), u]); throw e } }
    await new Promise(ok => setTimeout(ok, 1500 * 2 ** i))
  }
}
// RAPIDE=1 : les réponses sont déjà gardées, inutile d'espacer les demandes à Scryfall
vite = await createServer({ cacheDir: path.join(out, '.vite-' + process.pid), plugins: process.env.RAPIDE ? [{ name: 'vite-vite', transform: (c, id) => (id.endsWith('/lib/polite.ts') ? c.replace('560 : 110', '0 : 0') : undefined) }] : [], server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } })
const load = p => vite.ssrLoadModule(p)
const G = await load('/src/lib/games.ts'), N = await load('/src/lib/frNames.ts'), F = await load('/src/lib/frOnly.ts'), C = await load('/src/lib/cache.ts')

const T = await load('/src/lib/twins.ts'), S = await load('/src/lib/sport.ts'), L = await load('/src/lib/pokeLang.ts'), I = await load('/src/lib/i18n.ts')
await I.setAppLang?.(LANG)
if (process.env.POKE) L.setPokeLang(process.env.POKE)
for (const id of only) {
  const tag = id + (LANG !== 'fr' || process.env.POKE ? '-' + (process.env.POKE ?? LANG) : '')
  const g = G.gameMeta(id), all = await G.listSets(id)
  const sets = !FR ? all : id === 'pokemon' && !process.env.POKE ? all.filter(F.inFrCatalogue) : N.SPLIT_FR.has(id) ? (await N.markFr(id, all)).filter(s => s.region !== 'us') : all
  const rep = []
  await C.pool(sets, id === 'magic' ? 1 : 5, async s => {
    const r = { id: s.id, name: s.name, soon: !!s.soon, logo: s.logo, cards: [] }; rep.push(r)
    try {
      let d = await G.loadSet(id, s.id)
      if (id === 'pokemon' && FR && !process.env.POKE) d = F.frOnly(d, () => false)
      let cards = d.cards
      if (FR && N.hasFr(id)) { cards = await N.setCardsToFr(id, s.id, cards).catch(e => { r.frErr = String(e); return cards }); if (id === 'magic') cards = N.onlyFr(cards, () => false) }
      r.sealed = d.sealed?.length ?? 0
      r.cards = cards.map(c => [c.key, c.number, c.name, c.rarity, c.extra?.noFr ? '' : (S.isSport(id) ? S.sportPhoto(c) : G.picInLang(c)), c.extra ?? null])
      if (d.infos) r.foils = Object.fromEntries(Object.entries(d.infos).map(([k, v]) => [k, v.foils]))
    } catch (e) { r.err = String(e) }
  })
  fs.writeFileSync(path.join(out, tag + '.json'), JSON.stringify(rep))
  const n = rep.reduce((a, r) => a + r.cards.length, 0), no = rep.reduce((a, r) => a + r.cards.filter(c => !c[4]).length, 0)
  console.log(`${tag} : ${sets.length} ext, ${n} cartes, sans image ${no} (pas sorties ${rep.filter(r => r.soon).reduce((a, r) => a + r.cards.filter(c => !c[4]).length, 0)}), vides ${rep.filter(r => !r.cards.length && !r.err && !r.sealed).map(r => r.id).join(',')} erreurs ${rep.filter(r => r.err || r.frErr).map(r => r.id + ' ' + (r.err ?? r.frErr)).slice(0, 5).join(' | ')}`)
}
console.log('pannes', fails.length, JSON.stringify(fails.slice(0, 4))); await vite.close(); process.exit(0)
