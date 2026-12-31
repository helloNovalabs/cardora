// Portraits libres (Wikipédia / Wikimedia Commons) des sportifs dont aucune carte n'a de photo.
// Écrit src/data/portraits.json : { sport : { nom : fichier Commons } }. Usage : node scripts/sport-portraits.mjs
import fs from 'fs'
const D = 'src/data/albums/', info = {}
for (const p of ['src/data/sportAlbums.ts', 'src/data/moreAlbums.ts']) for (const l of fs.readFileSync(p, 'utf8').split('\n')) { const a = l.match(/"?\bid"?:\s*["']([^"']+)/), g = l.match(/"?\bgame"?:\s*["'](\w+)/); if (a && g) info[a[1]] = g[1] }
// La courte description anglaise de la page doit parler du bon sport : jamais la photo d'un homonyme
const SPORT = { basket: /basketball/i, moto: /motorcycle|racing|racer|rider|driver|nascar/i, nfl: /american football|quarterback|football (player|coach|running|wide|tight|line|corner|safety)/i, velo: /cyclist|cycling/i, combat: /wrestl|martial art|fighter|boxer|kickbox|UFC|judoka/i, hockey: /hockey/i, golf: /golf/i, foot: /football|soccer/i, tennis: /tennis/i, rugby: /rugby/i, baseball: /baseball|pitcher|shortstop|outfielder|infielder|catcher/i, jo: /athlete|swimmer|cyclist|football|soccer|runner|skateboard|surfer|player|gymnast|sprinter|paralymp|olymp|jumper|thrower|climber|fencer|judoka|skater|skier|biathl|rower|canoe|boxer/i, darts: /darts/i, voile: /sail|yacht|skipper|navigat/i, f1: /racing|driver/i }
const HINT = { basket: 'basketball', moto: 'motorcyclist', nfl: 'American football', velo: 'cyclist', combat: 'wrestler', hockey: 'ice hockey', golf: 'golfer', foot: 'footballer', tennis: 'tennis', rugby: 'rugby union', baseball: 'baseball', darts: 'darts player' }
// Le tirage et RC collés au nom (même règle que sportName dans src/lib/sport.ts)
const bare = s => (/^(Sticker|Card|Vignette)\b/.test(s) ? s : s.replace(/(?<=[\p{Ll}.)”"])(\d{1,5})?(RC)?$/u, ''))
const clean = s => bare(s).replace(/\s*\([^)]*\)/g, '').replace(/[“"][^”"]*[”"]\s*/g, '').replace(/^#\d+\s*/, '').trim()
const want = {}
for (const f of fs.readdirSync(D)) for (const r of JSON.parse(fs.readFileSync(D + f))) if (r[4] === '-' && !r[5]) {
  const g = info[f.slice(0, -5)]; if (!SPORT[g]) continue
  for (const part of r[1].split(/\s*\/\s*/)) { let n = clean(part); if (g === 'jo' || g === 'voile') n = n.split(' - ')[0].trim(); if (/ /.test(n) && !/\d/.test(n)) (want[g] ??= new Set()).add(n) }
}
const H = { headers: { 'user-agent': 'node-script/1.0 (generic client)' } }, out = {}, left = {}
// Une demande à la fois, une par seconde, et on attend quand Wikipédia le demande
const api = async q => { for (let k = 0; k < 6; k++) { await new Promise(r => setTimeout(r, 1100)); const r = await fetch('https://en.wikipedia.org/w/api.php?format=json&maxlag=5&' + q, H).catch(() => null); if (r?.ok) { const j = await r.json(); if (!j.error) return j } await new Promise(z => setTimeout(z, Math.min(60, Number(r?.headers.get('retry-after')) || 5 * (k + 1)) * 1000)) } console.log('ratée'); return {} }
const P = 'action=query&redirects=1&prop=pageimages|description&piprop=name&pilicense=free&pilimit=50&titles='
async function batch(g, names, title) {
  const by = new Map(names.map(n => [title(n), n])), r = (await api(P + encodeURIComponent([...by.keys()].join('|')))).query ?? {}
  const to = new Map([...(r.normalized ?? []), ...(r.redirects ?? [])].map(x => [x.from, x.to])), pages = new Map(Object.values(r.pages ?? {}).map(p => [p.title, p]))
  for (const [t0, n] of by) { let t = t0; for (let i = 0; i < 3 && to.has(t); i++) t = to.get(t); const p = pages.get(t); if (p?.pageimage && SPORT[g].test(p.description ?? '') && !/\.svg$/i.test(p.pageimage)) (out[g] ??= {})[n] = p.pageimage }
}
const jobs = []
for (const [g, s] of Object.entries(want)) { const l = [...s]; for (let i = 0; i < l.length; i += 50) jobs.push(() => batch(g, l.slice(i, i + 50), n => n)) }
const run = async js => { for (const j of js) await j() }
await run(jobs)
const save = () => fs.writeFileSync('src/data/portraits.json', JSON.stringify(out))
save()
// Les homonymes : « Cam Smith (golfer) »
for (const [g, s] of Object.entries(want)) if (HINT[g]) for (const h of [HINT[g], ...(g === 'nfl' ? ['wide receiver', 'running back'] : g === 'baseball' ? ['pitcher'] : g === 'foot' ? ['soccer'] : [])]) {
  const l = [...s].filter(n => !out[g]?.[n]); for (let i = 0; i < l.length; i += 50) await batch(g, l.slice(i, i + 50), n => `${n} (${h})`)
  save()
}
for (const [g, s] of Object.entries(want)) { left[g] = [...s].filter(n => !out[g]?.[n]); console.log(g, Object.keys(out[g] ?? {}).length, '/', s.size, left[g].slice(0, 6).join(', ')) }
fs.writeFileSync('src/data/portraits.json', JSON.stringify(out))
