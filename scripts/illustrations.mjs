/** L'illustration des extensions sans logo ni emballage (promos, kits, petits decks) : le dessin de leur carte vedette → public/data/set-art.json.
 *  Clé « jeu|extension » ; valeur : l'image de la carte, que l'appli recadre sur le dessin (SetLogo.tsx).
 *  À lancer avec le site ouvert en local :  node scripts/illustrations.mjs <dossier de playwright> http://localhost:5191   (ne garde que les extensions encore vides) */
import { createRequire } from 'module'; import fs from 'fs'
const [, , PW, SITE = 'http://localhost:5191'] = process.argv, OUT = new URL('../public/data/set-art.json', import.meta.url).pathname
const { chromium } = createRequire(PW)('playwright'), b = await chromium.launch({ channel: 'chrome' })
const p = await (await b.newContext({ locale: 'fr-FR', serviceWorkers: 'block' })).newPage()
await p.goto(SITE + '/confidentialite', { waitUntil: 'domcontentloaded' })
const have = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT)) : {}
const got = await p.evaluate(async have => {
  const G = await import('/src/lib/games.ts'), F = await import('/src/lib/frNames.ts'), A = await import('/src/lib/setArt.ts'), out = {}, none = []
  const ok = u => new Promise(r => { const i = new Image(); i.referrerPolicy = 'no-referrer'; i.onload = () => r(i.naturalWidth > 60); i.onerror = () => r(false); i.src = u; setTimeout(() => r(false), 9000) })
  const plain = t => (t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  await Promise.all(G.pickGames().filter(g => g.shelf !== 'sport').map(async g => {
    let l = await G.listSets(g.id); if (F.SPLIT_FR.has(g.id)) l = (await F.markFr(g.id, l)).filter(s => s.region !== 'us')
    let i = 0
    await Promise.all(Array.from({ length: 5 }, async () => { while (i < l.length) {
      const s = l[i++], key = g.id + '|' + s.id
      if (s.logo && await ok(s.logo) || s.badge && await ok(s.badge.img)) continue
      const a = have[key] ? null : await A.setArt(g.id, s).catch(() => null)
      if (a && await ok(a.src)) continue
      const d = await G.loadSet(g.id, s.id).catch(() => null), cards = (d?.cards ?? []).filter(c => c.image && !/[eé]nergie|energy|\bmetal\b|token|signed/i.test(c.name) && !c.extra?.noFr)
      const name = plain(s.name), eur = c => { const x = d.prices?.[c.key]; return x?.value ?? 0 }, star = c => { const w = plain(c.name).split(/[ ,(-]/)[0]; return w.length > 3 && name.split(/[^a-z0-9]+/).includes(w) ? 1 : 0 }
      cards.sort((x, y) => star(y) - star(x) || eur(y) - eur(x))
      let done = false
      for (const c of cards.slice(0, 5)) if (await ok(c.image)) { out[key] = c.image; done = true; break }
      if (!done) none.push(`${key} (${s.name}) ${d?.cards?.length ?? 'rien'}`)
    } }))
  }))
  return { out, none }
}, have)
await b.close()
fs.writeFileSync(OUT, JSON.stringify(Object.fromEntries(Object.entries({ ...have, ...got.out }).sort(([a], [b]) => (a < b ? -1 : 1)))))
console.log(Object.keys(got.out).length, 'illustrées ; encore vides :', got.none.length); console.log(got.none.join('\n'))
