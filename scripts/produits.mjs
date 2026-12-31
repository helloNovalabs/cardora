// Le catalogue de la page « Produits » : public/data/produits/{fr,en}/<jeu>.json
// Il passe par le même code que l'appli (un produit = une case, noms français). À relancer quand de nouveaux produits sortent :
//   node scripts/produits.mjs <dossier de cache> [jeu…]
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { createServer } from 'vite'

const [cache, ...only] = process.argv.slice(2)
if (!cache) throw new Error('Donne un dossier de cache')
mkdirSync(cache, { recursive: true })
const box = new Map()
globalThis.localStorage = { getItem: k => box.get(k) ?? null, setItem: () => {}, removeItem: () => {}, key: () => null, length: 0 }
globalThis.document = { documentElement: {}, addEventListener() {} }

// TCGCSV : l'appli se présente par son nom et ne demande chaque fichier qu'une fois, sans se presser
const real = globalThis.fetch
let line = Promise.resolve(), asked = 0
globalThis.fetch = async (u, init) => {
  const url = String(u?.url ?? u)
  if (url.startsWith('/data/')) { const f = join('public', url); return existsSync(f) ? new Response(readFileSync(f)) : new Response('', { status: 404 }) }
  if (/^\/tcg\/\d+\/\d+\/prices$/.test(url)) return Response.json({ results: [] }) // pas de prix dans ce catalogue
  if (!url.startsWith('/tcg/') && !/^https:\/\/(api\.tcgdex\.net|api\.scryfall\.com|db\.ygoprodeck\.com|api\.lorcast\.com)/.test(url)) return url.startsWith('/') ? new Response('', { status: 404 }) : real(u, init)
  const f = join(cache, createHash('sha1').update(url).digest('hex'))
  if (existsSync(f)) return new Response(readFileSync(f))
  const mine = line.then(() => new Promise(r => setTimeout(r, 110)))
  line = mine; await mine
  asked++
  const res = await real(url.startsWith('/tcg/') ? 'https://tcgcsv.com/tcgplayer' + url.slice(4) : url, { headers: { 'user-agent': 'Cardora/1.0.0', accept: 'application/json' } })
  if (!res.ok) return res
  const b = Buffer.from(await res.arrayBuffer()); writeFileSync(f, b)
  return new Response(b)
}

const s = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
const load = f => s.ssrLoadModule('/src/lib/' + f + '.ts')
const [G, U, P, L, I, F, O, T, N] = await Promise.all(['games', 'sealedUnits', 'products', 'pokeLang', 'i18n', 'frNames', 'frOnly', 'tcg', 'nomsProduits'].map(load))

for (const lang of ['fr', 'en']) {
  await I.setAppLang(lang)
  const games = G.GAMES.filter(g => g.tcg && (lang === 'en' || G.gameInFr(g) || g.id === 'pokemonjp') && (!only.length || only.includes(g.id)))
  for (const { id: game, tcg } of games) {
    L.setPokeLang(game === 'pokemonjp' ? 'ja' : lang)
    let sets = await G.listSets(game)
    if (lang === 'fr') sets = game === 'pokemon' ? sets.filter(O.inFrCatalogue) : (await F.markFr(game, sets).catch(() => sets)).filter(x => x.region !== 'us')
    const all = []
    let bad = 0
    for (let i = 0; i < sets.length; i += 6) {
      all.push(...(await Promise.all(sets.slice(i, i + 6).map(async set => {
        try {
          const d = { set, cards: [], prices: {} }
          if (game === 'pokemon' && G.isPokeTcgSet(set.id)) d.sealed = await T.tcgSealed(tcg, set.id.slice(4))
          else if (G.isTcgOnly(game)) d.sealed = await T.tcgSealed(tcg, set.id)
          const l = await U.setUnits(game, d)
          // Un coffret sorti seulement en France montre sa carte promo : il faut les cartes de l'extension
          if (l.some(u => u.solo && !u.x.image)) { const full = await G.loadSet(game, set.id).catch(() => null); if (full) for (const u of await U.setUnits(game, full)) { const w = l.find(x => x.x.id === u.x.id); if (w) w.x = u.x } }
          return l.map(u => ({ u, set }))
        } catch (e) { bad++; console.error('  !', game, set.id, e.message); return [] }
      }))).flat())
    }
    // Un coffret rangé dans plusieurs extensions, ou décrit deux fois : une seule case
    // Il est compté dans l'extension dont il porte le nom, jamais dans celles où il est seulement cité
    const own = ({ u, set }) => { const n = set.name.replace(/^[A-Z0-9-]+: /, ''); const w = /\b(wave [\d.]+|exclusive)\b/i, a = w.exec(set.name)?.[0].toLowerCase(), b = w.exec(u.x.name)?.[0].toLowerCase(); return a && a === b ? 99 : u.x.name.toLowerCase().includes(n.toLowerCase()) ? n.length : 0 }
    const rank = all.map((r, i) => ({ ...r, i, own: own(r) })).sort((a, b) => (a.u.far ?? 0) - (b.u.far ?? 0) || b.own - a.own || a.i - b.i)
    const seen = new Map(), names = new Map(), known = lang === 'fr' && game === 'pokemon' ? await N.frProducts() : () => undefined
    for (const { u, set } of rank) {
      if (lang === 'fr' && (F.usOnly(u.x.name) || (game !== 'pokemonjp' && U.foreign(u.badge)))) continue
      if (u.opts.some(o => seen.has(o.x.id))) continue
      const row = { u, set, date: u.solo?.date ?? u.set.date ?? set.date ?? '' }
      u.title = u.title.replace(/ – Retail$/, '') // le même produit, vendu en magasin
      // Même nom français : une seule case (les autres jeux gardent leurs deux produits si le nom anglais change)
      const k = u.title.toLowerCase() + '|' + (known(u.x)?.name || (lang === 'fr' && game === 'pokemon') ? '' : u.x.name.toLowerCase().replace(/\s*\(retail\)|^pokemon tcg: (swsh )?/g, '').replace('spell ruler', 'magic ruler').replace(/ ?\[.*?(edition|english)\]/, ''))
      if (names.has(k)) { const w = names.get(k); if (process.env.VOIR) console.log('  =', u.title, '|', w.u.x.name, w.set.id, '|', u.x.name, set.id); w.more = [...(w.more ?? []), ...u.opts.map(o => o.x.id)]; if (!w.u.x.image && u.x.image) Object.assign(w, { u, set }); u.opts.forEach(o => seen.set(o.x.id, w)); continue }
      names.set(k, row); u.opts.forEach(o => seen.set(o.x.id, row))
    }
    // Sans date connue : rangé près du produit entré au même moment chez TCGplayer (pour l'ordre seulement, jamais affiché)
    const dated = [...names.values()].filter(r => r.date && !r.u.solo).sort((a, b) => a.u.x.id - b.u.x.id)
    const near = r => { if (r.date || !dated.length) return r.date; let lo = 0, hi = dated.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (dated[m].u.x.id < r.u.x.id) lo = m + 1; else hi = m } const by = dated.slice(Math.max(0, lo - 3), lo + 4).map(x => x.date).sort(); return by[by.length >> 1] }
    const rows = [...names.values()].map(r => ({ ...r, at: near(r) })).sort((a, b) => b.at.localeCompare(a.at)).map(({ u, set, date, more = [] }) => {
      const img = !u.x.image ? 0 : u.x.image === T.tcgImage(u.x.id) ? 1 : u.x.image
      const others = [...new Set([...u.opts.map(o => o.x.id), ...more])].filter(i => i !== u.x.id)
      const r = [u.x.id, set.id, u.title, P.catOf(u.x.name), img, date.slice(0, 10), u.x.name === u.title ? '' : u.x.name]
      return others.length ? [...r, others] : r
    })
    mkdirSync(`public/data/produits/${lang}`, { recursive: true })
    const f = `public/data/produits/${lang}/${game}.json`
    if (bad > 3) { console.error('  pas écrit :', f); continue }
    writeFileSync(f, '[\n' + rows.map(r => JSON.stringify(r)).join(',\n') + '\n]\n')
    const n = {}; for (const r of rows) n[r[3]] = (n[r[3]] ?? 0) + 1
    console.log(lang, game, rows.length, 'produits', sets.length, 'ext.', rows.filter(r => !r[4]).length, 'sans photo', JSON.stringify(n), 'demandes', asked)
  }
}
await s.close(); process.exit(0)
