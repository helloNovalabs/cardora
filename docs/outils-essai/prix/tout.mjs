// Contrôle complet : ouvre chaque extension montrée en français avec le vrai code de l'appli, et note chaque carte sans prix.
// caffeinate -is node docs/outils-essai/prix/tout.mjs <dossier de sortie> [jeu…]
// Relançable : les réponses sont gardées dans <sortie>/cache pendant 20 heures.
import { createServer } from 'vite'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
const [out, ...only] = process.argv.slice(2)
const cache = process.env.CACHE ?? path.join(out, 'cache'); fs.mkdirSync(cache, { recursive: true })
// LANGUE=en : le catalogue complet d'une autre langue (tous les jeux, et pokemonjp / pokemonzh si on les nomme)
const LANG = process.env.LANGUE ?? 'fr', FR = LANG === 'fr'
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
const games = (FR ? G.pickGames() : G.GAMES).filter(g => g.shelf !== 'sport' && (!only.length || only.includes(g.id)))
for (const g of games) {
  const all = await G.listSets(g.id)
  const sets = !FR ? all : g.id === 'pokemon' ? all.filter(F.inFrCatalogue) : N.SPLIT_FR.has(g.id) ? (await N.markFr(g.id, all)).filter(s => s.region !== 'us') : all
  const rep = []
  let done = 0
  await C.pool(sets, g.id === 'magic' ? 1 : 4, async s => {
    const r = { id: s.id, name: s.name, date: s.date, soon: !!s.soon, n: 0, no: [], cur: {} }
    rep.push(r)
    try {
      let d = await G.loadSet(g.id, s.id)
      if (g.id === 'pokemon') { if (FR) d = F.frOnly(d, () => false); await G.fillPrices(d.cards, d.prices, () => {}) }
      const cards = g.id === 'magic' && FR ? N.onlyFr(await N.setCardsToFr('magic', s.id, d.cards).catch(e => { r.frErr = String(e); return d.cards }), () => false) : d.cards
      r.n = cards.length; r.noimg = cards.filter(c => !c.image).length
      for (const c of cards) { const p = d.prices[c.key]; if (process.env.PRIX) (r.px ??= []).push([c.key, c.number, c.name, c.rarity, c.image, p]); if (p?.value > 0) r.cur[p.source] = (r.cur[p.source] ?? 0) + 1; else r.no.push({ key: c.key, id: c.id, num: c.number, name: c.name, en: c.en, r: c.rarity }) }
    } catch (e) { r.err = String(e) }
    if (++done % 25 === 0) console.log(g.id, done + '/' + sets.length)
  })
  fs.writeFileSync(path.join(out, g.id + '.json'), JSON.stringify(rep))
  const sum = f => rep.reduce((a, r) => a + f(r), 0)
  console.log(`== ${g.id} : ${sets.length} extensions, ${sum(r => r.n)} cartes, sans prix ${sum(r => r.no.length)} (dont pas sorties ${sum(r => r.soon ? r.no.length : 0)}), sans image ${sum(r => r.noimg ?? 0)}, erreurs ${rep.filter(r => r.err).map(r => r.id + ':' + r.err).slice(0, 12).join(' | ') || 0}`)
}
fs.writeFileSync(path.join(out, 'pannes.json'), JSON.stringify(fails)); console.log('pannes réseau', fails.length)
await vite.close(); process.exit(0)
