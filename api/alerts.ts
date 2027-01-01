/**
 * Cardora : le travail du matin, lancé chaque jour par Vercel (voir `crons` dans vercel.json).
 *  1. Historique des prix : pour toutes les cartes que quelqu'un possède ou veut, on relève le prix du jour
 *     et on l'écrit dans la table price_history (une ligne par carte et par jour). C'est ce qui permet
 *     d'afficher la courbe sur plusieurs mois et plusieurs années sur la fiche d'une carte.
 *     On relève aussi le scellé suivi (clé « sealed:<cat>/<groupe>/<produit> ») et TOUTES les cartes des classeurs suivis
 *     des jeux TCGplayer (un seul fichier de prix par extension) : l'appli en tire ses moyennes 7 et 30 jours.
 *  2. Alertes « prix cible atteint » : pour chaque compte qui a coché « Me prévenir par e-mail »,
 *     UN e-mail avec les cartes voulues passées sous le prix cible. Chaque alerte n'est envoyée qu'une fois
 *     (table alert_sent) ; si le prix remonte au-dessus de la cible, elle pourra repartir plus tard.
 *
 * Réglages à mettre dans Vercel (Settings > Environment Variables), jamais dans le code :
 *   SUPABASE_SECRET_KEY  clé secrète Supabase (Project Settings > API Keys > Secret keys)   (historique + alertes)
 *   CRON_SECRET          un mot de passe au hasard (Vercel l'envoie tout seul au lancement du matin) (historique + alertes)
 *   BREVO_API_KEY        clé API Brevo (SMTP & API > API Keys)                                (alertes seulement)
 *   ALERT_FROM           adresse d'expéditeur vérifiée dans Brevo                              (alertes seulement)
 */
import { cmPrices, FLAT, type CmRow } from './_cm.js'
import { stripeKey } from './_plus.js'
import { sendSignals } from './_signal.js'
import { RIGHTS, type Tier } from '../src/lib/plusInfo.js'
import { SITE, button, cards, esc, shell, title } from './_mail.js'
import { copiesOf } from '../src/lib/copies.js'
import { condRate, langRate } from '../src/lib/langPrice.js'
import { canonVersion } from '../src/lib/versions.js'
import type { Owned } from '../src/lib/store.js'

export const maxDuration = 60

const SB = 'https://rjnodshmmhdkfskmqwbf.supabase.co'
/** 1 dollar en euros : le taux du jour est lu au début de chaque relevé (secours : 21/12/2026) */
let USD_TO_EUR = 0.934
/** Jeux suivis par TCGplayer (via TCGCSV) : numéro de catégorie. Le même tableau que src/lib/games.ts. */
const TCG: Record<string, number> = { riftbound: 89, pokemonjp: 85, dbfw: 80, swu: 79, digimon: 63, gundam: 86, fab: 62, unionarena: 81, weiss: 20, vanguard: 16, dbs: 27, fftcg: 24, sorcery: 77, grandarchive: 74, shadowverse: 73, hololive: 87, godzilla: 88, palworld: 91, cyberpunk: 92, cookierun: 90, battlespirits: 72, wixoss: 67, forceofwill: 17, metazoo: 66, elestrals: 83, universus: 25, swdestiny: 26, dbz: 23, buddyfight: 19, transformers: 57, alphaclash: 78, akora: 75, wow: 13, warhammer: 54, bakugan: 58, munchkin: 53, metax: 30, chronoclash: 60, gateruler: 65, argentsaga: 61, kryptik: 76, ikorr: 94, dragoborne: 28, caster: 37, exodus: 47, zombie: 36, onepiece: 68 }

type Card = { key: string; game: string; id: string; setId: string; name: string; image: string; number?: string }
type Wish = { card: Card; target: number | null; addedAt?: number }
type Own = { card: Card; sell?: number | null; grade?: { value?: number | null; n?: number } | null; qty?: number; price?: Owned['price']; lang?: string; copies?: Owned['copies'] }
type Data = { owned?: Record<string, Own>; wish?: Record<string, Wish>; alerts?: { email?: boolean }
  followed?: { game: string; setId: string }[]; sealed?: { src?: string }[] }
/** Prix d'une carte dans sa monnaie d'origine (euros Cardmarket, ou dollars TCGplayer). */
type P = { v: number; cur: 'EUR' | 'USD'; /** Prix brut (tendance Cardmarket), écrit dans l'historique pour que les courbes restent comparables */ raw?: number; /** Prix peu sûr : pas de « flambe » */ doubt?: boolean }

/* Le prix d'une carte en bon état : le même calcul que src/lib/priceAvg.ts (goodPrice, saneMarket), à garder pareil. */
const OLD = /^(base|basep|gym|neo|lc|si|ecard|wp|np|ex|pop|tk|dp|pl|ru|hgss|col|bw|xy|g1|dc|dv)/
type TPx = { marketPrice?: number; lowPrice?: number }
/** Le même que saneMarket dans src/lib/priceAvg.ts : une vraie vente, jamais une annonce. */
const sale = (tp?: TPx | null): number | null => { const m = n(tp?.marketPrice), l = n(tp?.lowPrice); return m && !(l && l > 5 && m < l / 10) ? m : null }
export function goodEur(id: string, cm: (number | null)[], tp?: TPx): number | null {
  const l = cm.filter((x): x is number => x != null).sort((a, b) => a - b)
  if (!l.length) return null
  const h = l.length >> 1, m = Math.round((l.length % 2 ? l[h] : (l[h - 1] + l[h]) / 2) * 100) / 100
  const t = sale(tp)
  if (!t || !id || id === 'eu' || id === 'jp' || m < 2 || t * USD_TO_EUR <= m * 1.3) return m
  const w = OLD.test(id) && !/^exu/.test(id) ? 1 : .6
  return Math.round((m * (1 - w) + t * USD_TO_EUR * w) * 100) / 100
}

/** Le même que SOLD dans src/lib/priceAvg.ts : prix tirés des ventes eBay, en euros. */
export const SOLD: Record<string, number> = { 'ex11-113': 3420, 'sv08.5-161': 990, 'ecard1-6': 950, 'ex3-100': 920, 'col1-SL6': 500, 'ex6-7': 78, 'ex15-100': 10950, 'ex13-104': 10160, 'ex8-105': 6560, 'ex13-102': 4840, 'ex15-101': 4830, 'bw8-134': 1025, 'np-7': 870, 'smp-SM166': 200, 'smp-SM148': 175, 'exu-H': 28, 'ex11-112': 3790, 'ex16-102': 2200, 'np-31': 175, 'ex8-107': 24500, 'ex8-106': 5100, 'ex14-99': 2840, 'ex14-100': 2210, 'ex12-92': 1700, 'dpp-DP05': 2000, 'dpp-DP25': 500, 'ex12-88': 680, 'bwp-BW74': 590, 'dp3-14': 445, 'np-5': 410, 'xy7-89': 45, 'ex13-6': 60, 'bwp-BW53': 60, 'ecard2-30': 60, 'ecard2-33': 80, 'hgss3-88': 415, 'ex11-12': 520, 'np-9': 175, 'ex15-94': 115, 'xy10-105a': 115, 'col1-SL10': 1570, 'pop4-5': 750, 'pop5-16': 11200, 'pop5-17': 9300, 'ex7-107': 9200, 'ex7-109': 5000, 'ecard2-H28': 1260, 'ecard2-150': 1690, 'dp5-99': 1070, 'col1-SL1': 900, 'ex3-90': 790, 'pop4-17': 745, 'ecard2-H21': 360, 'ecard2-H12': 255, 'pl2-105': 220, 'pop4-11': 150, 'bw8-137': 450, 'bw8-132': 420, 'sm9-164': 325, 'ex5-94': 310, 'ex11-16': 195, 'neo4-7': 190, 'xyp-XY110': 150, 'sm7.5-78': 100, 'hgss3-THREE': 100, 'hgss1-4': 70, 'xy7-88': 65, 'ecard2-22': 21 }

/** Une ligne de cmPrices('pokefix') sous la forme des chiffres de TCGdex. Le même que dans src/lib/euPrices.ts. */
export const pokeFigs = (r: CmRow): Record<string, number> => Object.fromEntries(['avg', 'avg30', 'trend', 'avg7', 'low', 'avg1'].flatMap((k, i) => [[k, r[i] ?? 0], [`${k}-holo`, r[i + 6] ?? 0]]))

type Figs = { avg: number | null; avg30: number | null; trend: number | null; avg7: number | null; low: number | null; avg1?: number | null }
/** Le même que realLow dans src/lib/priceAvg.ts : une annonce délirante ne remplace pas les ventes de la semaine et du mois. */
const realLow = (f: Figs): Figs => {
  const a = f.avg7 ?? 0, b = f.avg30 ?? 0
  if (Math.max(f.trend ?? 0, f.avg1 ?? 0) >= (f.low ?? 0) / 2) return f
  return a > 0 && b > 0 && (a !== b || f.avg !== a) && Math.max(a / b, b / a) <= 2.5 && (f.low ?? 0) > 4 * Math.max(a, b) ? { ...f, low: null } : f
}
/** Prix instable, incertain, ou tiré d'une seule vente : les mêmes repères que shaky, unsure et thin dans src/lib/priceAvg.ts (autres jeux : instable seulement, comme euPrice). */
const doubtful = (id: string, f: Figs, t: number | null, m: number): boolean => {
  const l = [f.trend, f.avg30, f.avg7].filter((x): x is number => !!x && x > 0), hi = Math.max(...l)
  if (l.length > 1 && hi >= 5 && hi / Math.min(...l) > 2) return true
  if (id === 'eu') return false
  const one = f.avg1
  if (one && one >= 5 && one === f.avg7 && one === f.avg30 && (t == null || Math.max(t / one, one / t) > 2)) return true
  return t != null && Math.max(m, t) >= 2 && t > m * 4
}
/** Le même que US_EN_ONLY dans src/lib/priceAvg.ts : le prix américain ne vaut que pour la carte anglaise. */
export const US_EN_ONLY = new Set(['svp-150', 'svp-224'])

/** Le même calcul que pokePrice dans src/lib/priceAvg.ts. `us` : le prix vient de TCGplayer. */
export function pokeEur(id: string, cm0: Figs, tp?: TPx, wrong = false): { v: number; m: number; us: boolean; doubt?: boolean } | null {
  if (US_EN_ONLY.has(id)) tp = undefined
  const usd = sale(tp), t = usd ? Math.round(usd * USD_TO_EUR * 100) / 100 : null, cm = t ? cm0 : realLow(cm0)
  if (!t && !cm.avg30 && !cm.avg7 && Math.max(cm.avg ?? 0, cm.trend ?? 0) >= 20000) return null
  const all = wrong ? [] : [cm.avg, cm.avg30, cm.trend, cm.avg7].filter(x => x != null && x >= (cm.low ?? 0) / 2)
  // La tendance seule quand elle suit la moyenne du mois (steady dans priceAvg.ts)
  const a = cm.avg30, r = cm.trend, list = r && a && all.includes(r) && all.includes(a) && Math.max(r / a, a / r) <= 1.25 ? [r] : all
  // Autres jeux, chiffres européens contradictoires : le prix américain est une voix de plus
  const other = id === 'eu' || id === 'jp'
  if (other && t && list.length > 1) list.push(t)
  const m = goodEur('', list), v = goodEur(id, list, tp)
  if (m == null || v == null) return t ? { v: t, m: t, us: true } : null
  if (t && Math.max(m, t) >= 2 && m > t * 3 && !(id === 'jp' && !(n(tp?.lowPrice) && n(tp?.lowPrice)! * USD_TO_EUR <= t * 1.5 && (cm.avg30 ?? 0) > t * 10) && (cm.low ?? 0) > t * 1.5 && (cm.avg30 ?? 0) > t * 2)) return { v: t, m: t, us: true }
  // Autres jeux : dix fois moins cher qu'aux États-Unis, une panne ou une autre version
  if (other && t && t >= 5 && t > m * 10) return { v: t, m: t, us: true }
  const y = t && v > m * 5 ? Math.round(Math.min(v, Math.max(m * 5, Math.sqrt(m * t))) * 100) / 100 : v, l = cm.low ?? 0
  // Annonce américaine bien moins chère : entre les deux (calm dans priceAvg.ts)
  const ul = (n(tp?.lowPrice) ?? 0) * USD_TO_EUR * 1.3, x = ul && y > m && y > ul && !other && OLD.test(id) && !/^exu/.test(id) ? Math.round(Math.max(m, Math.sqrt(y * ul)) * 100) / 100 : y
  // Jamais moins que l'annonce la moins chère (floor dans priceAvg.ts)
  return { v: l <= x || (t && t < x) ? x : Math.round((l <= x * 2 ? l : Math.sqrt(l * x)) * 100) / 100, m, us: false, ...(doubtful(id, cm, t, m) ? { doubt: true } : {}) }
}

const n = (v: unknown): number | null => { const x = Number(v); return Number.isFinite(x) && x > 0 ? x : null }
const eurOf = (p: P) => (p.cur === 'USD' ? Math.round(p.v * USD_TO_EUR * 100) / 100 : p.v)
const chunks = <T,>(l: T[], k: number) => Array.from({ length: Math.ceil(l.length / k) }, (_, i) => l.slice(i * k, i * k + k))
async function get(url: string, init?: RequestInit) {
  const r = await fetch(url, { ...init, headers: { 'User-Agent': 'Cardora/1.0', Accept: 'application/json', ...(init?.headers as Record<string, string>) } })
  return r.ok ? r.json() : null
}
async function pool<T>(list: T[], k: number, f: (x: T) => Promise<void>) {
  let i = 0
  await Promise.all(Array.from({ length: k }, async () => { while (i < list.length) { const x = list[i++]; try { await f(x) } catch { /* on passe */ } } }))
}

/** Le prix du jour de toutes les cartes, en regroupant les demandes quand la source le permet. */
export async function pricesNow(cards: Card[]): Promise<Map<string, P>> {
  const out = new Map<string, P>()
  eus.clear()
  const of = (g: string) => cards.filter(c => c.game === g)
  const [rate, bads] = await Promise.all([get('https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR').catch(() => null), get(`${SITE}/data/poke-wrong.json`).catch(() => null)])
  if (rate?.rates?.EUR > 0.6 && rate.rates.EUR < 1.5) USD_TO_EUR = rate.rates.EUR
  // Cartes que TCGdex relie au mauvais produit Cardmarket
  const wrong = new Set<string>((Array.isArray(bads) ? bads as string[] : []).filter(x => !US_EN_ONLY.has(x)))
  // La bonne fiche de ces cartes (scripts/pokemon.py), comme dans l'appli
  const fixes = of('pokemon').some(c => wrong.has(c.id)) ? await cmPrices('pokefix') : null
  // Les cartes que TCGdex laisse sans prix américain (scripts/pokemon-us.py), par extension TCGplayer
  const usAt = (of('pokemon').length ? await get(`${SITE}/data/poke-us.json`).catch(() => null) : null) as Record<string, [number, number]> | null
  const usBy = new Map<number, Promise<Map<number, TPx>>>()
  const usFig = async (id: string): Promise<TPx | undefined> => {
    const at = usAt?.[id]
    if (!at) return undefined
    if (!usBy.has(at[0])) usBy.set(at[0], groupFigs(`3/${at[0]}`))
    return (await usBy.get(at[0])!).get(at[1])
  }

  // Pokémon : Cardmarket via TCGdex, carte par carte
  await pool(of('pokemon'), 10, async c => {
    if (SOLD[c.id]) { out.set(c.key, { v: SOLD[c.id], cur: 'EUR' }); return }
    const d = await get(`https://api.tcgdex.net/v2/en/cards/${encodeURIComponent(c.id)}`), pr = d?.pricing
    // Une carte qui n'existe qu'en Holo : le même choix que usMain dans src/lib/priceAvg.ts
    const main = d?.variants?.holo && !d.variants.normal ? ['holofoil', 'normal'] : ['normal', 'holofoil']
    const fix = fixes?.[c.id], cm = fix ? pokeFigs(fix) : pr?.cardmarket
    // Reliée par scripts/pokemon-us.py : ce lien passe devant celui de TCGdex (Collection Radieuse…)
    const mine = await usFig(c.id), usPr = mine ? {} : pr?.tcgplayer ?? {}, tps = Object.entries(usPr).filter((e): e is [string, TPx] => !!e[1] && typeof e[1] === 'object')
    const tp = (tps.find(([k]) => k === main[0]) ?? tps.find(([k]) => k === main[1]) ?? tps.find(([k]) => k.startsWith('unlimited')))?.[1] ?? mine
    const bad = !fix && wrong.has(c.id), figs = (h: string): Figs => ({ avg: n(cm?.['avg' + h]), avg30: n(cm?.['avg30' + h]), trend: n(cm?.['trend' + h]), avg7: n(cm?.['avg7' + h]), low: n(cm?.['low' + h]), avg1: n(cm?.['avg1' + h]) })
    const good = pokeEur(c.id, figs(''), tp, bad) ?? (bad ? null : pokeEur(c.id, figs('-holo'), tp))
    if (good && !good.us) { out.set(c.key, { v: good.v, cur: 'EUR', raw: good.m, ...(good.doubt ? { doubt: true } : {}) }); return }
    if (good) { out.set(c.key, { v: Math.round(good.v / USD_TO_EUR * 100) / 100, cur: 'USD' }); return }
    // Pas de prix Cardmarket : le prix TCGplayer (comme dans l'appli)
    for (const x of Object.values(usPr) as TPx[]) {
      const u = sale(x)
      if (u) { out.set(c.key, { v: u, cur: 'USD' }); return }
    }
  })
  // Magic : Scryfall, 75 cartes par demande
  for (const part of chunks(of('magic'), 75)) {
    const d = await get('https://api.scryfall.com/cards/collection', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifiers: part.map(c => ({ id: c.id })) }) }).catch(() => null)
    for (const x of d?.data ?? []) { const v = n(x.prices?.eur) ?? n(x.prices?.eur_foil), us = n(x.prices?.usd) ?? n(x.prices?.usd_foil) ?? n(x.prices?.usd_etched), same = n(x.prices?.eur) ? n(x.prices?.usd) : n(x.prices?.usd_foil) ?? n(x.prices?.usd_etched); if (v && !(same && ((v >= 20 && v > same * 20) || (same >= 20 && same > v * 20)))) out.set(`magic:${x.id}`, { v, cur: 'EUR', ...(same && Math.max(v, same) >= 5 && Math.max(v / same, same / v) > 4 ? { doubt: true } : {}) }); else if (us) out.set(`magic:${x.id}`, { v: us, cur: 'USD' }) }
  }
  // Ce que Scryfall ne relie pas (Art Series) : le même choix que magicFix dans src/lib/euPrices.ts
  const lone = of('magic').filter(c => !out.has(c.key)), fixed = lone.length ? await cmPrices('magicfix') : null
  for (const c of lone) { const p = euP(fixed?.[c.id.slice(0, 8)], null, false); if (p) out.set(c.key, p) }
  // Yu-Gi-Oh! : le prix de l'extension chez TCGplayer, ou en Europe quand la carte est reliée à Cardmarket (comme l'appli)
  if (of('yugioh').length) await ygoPrices(of('yugioh'), out)
  // Le reste : YGOPRODeck, 50 codes par demande. Une carte = une impression (id « code~rareté », extension = setId) :
  // le prix de cette édition (TCGplayer, en dollars), sinon le prix Cardmarket le plus bas (anciennes fiches « code » seul)
  const ygo = of('yugioh').filter(c => !out.has(c.key)), code = (c: Card) => c.id.split('~')[0]
  for (const part of chunks([...new Set(ygo.map(code))], 50)) {
    const d = await get(`https://db.ygoprodeck.com/api/v7/cardinfo.php?id=${part.map(encodeURIComponent).join(',')}`).catch(() => null)
    for (const x of d?.data ?? []) for (const c of ygo.filter(c => code(c) === String(x.id))) {
      const rarity = c.id.includes('~') ? c.id.slice(c.id.indexOf('~') + 1) : null
      const print = rarity != null ? (x.card_sets ?? []).find((s: { set_name: string; set_rarity: string }) => s.set_name === c.setId && s.set_rarity === rarity) : null
      const ed = n(print?.set_price), cm = n(x.card_prices?.[0]?.cardmarket_price)
      if (ed) out.set(c.key, { v: ed, cur: 'USD' }); else if (cm) out.set(c.key, { v: cm, cur: 'EUR' })
    }
  }
  // Lorcana : Lorcast, carte par carte ; prix européen quand la carte est reliée à Cardmarket
  const lor = of('lorcana').length ? await euTable('lorcana') : null
  await pool(of('lorcana'), 5, async c => {
    const d = await get(`https://api.lorcast.com/v0/cards/${encodeURIComponent(c.id)}`)
    const usd = n(d?.prices?.usd), v = usd ?? n(d?.prices?.usd_foil)
    if (v) out.set(c.key, euP(lor?.[d.tcgplayer_id], v, !usd))
  })
  // Tous les jeux TCGplayer : un fichier de prix par extension
  const groups = new Map<string, Card[]>()
  for (const c of cards) { const k = tcgGroup(c.game, c.setId); if (k && !out.has(c.key)) groups.set(k, [...(groups.get(k) ?? []), c]) }
  await pool([...groups.entries()], 6, async ([k, list]) => {
    const [best, eu] = await Promise.all([groupPrices(k), euTable(list[0].game)])
    for (const c of list) { const b = best.get(Number(c.id)); if (b) { const p = euP(eu?.[c.id], b.v, !FLAT.has(list[0].game) && !b.normal, c.game === 'pokemonjp', b.low); if (p) out.set(c.key, p) }
      // Pas de prix américain (carte géante ancienne) : le prix européen seul, comme dans l'appli
      else if (eu?.[c.id] && FLAT.has(c.game)) { const p = euP(eu[c.id], null, false, c.game === 'pokemonjp'); if (p) out.set(c.key, p) } }
  })
  return out
}

/** « catégorie/groupe » TCGplayer d'une extension (jeux TCGplayer, et promos Pokémon « tcg-<groupe> »). */
export function tcgGroup(game: string, setId: string): string | null {
  if (game === 'pokemon' && /^tcg-\d+$/.test(setId)) return `3/${setId.slice(4)}`
  return TCG[game] && /^\d+$/.test(setId) ? `${TCG[game]}/${setId}` : null
}

/** Les chiffres de chaque produit d'une extension TCGplayer (version « Normal » d'abord). */
async function groupFigs(k: string): Promise<Map<number, TPx>> {
  const d = await get(`https://tcgcsv.com/tcgplayer/${k}/prices`).catch(() => null), out = new Map<number, TPx>()
  // La Reverse en dernier, comme tcgPrices dans src/lib/tcg.ts
  const late = (p: { subTypeName?: string }) => Number(p.subTypeName === 'Reverse Holofoil')
  for (const p of [...(d?.results ?? [])].sort((x, y) => late(x) - late(y))) if (sale(p) && (!out.has(p.productId) || p.subTypeName === 'Normal')) out.set(p.productId, p)
  return out
}

/** Le prix de chaque produit d'une extension TCGplayer (version « Normal » d'abord), en dollars. */
async function groupPrices(k: string): Promise<Map<number, { v: number | null; normal: boolean; low: number | null }>> {
  const d = await get(`https://tcgcsv.com/tcgplayer/${k}/prices`)
  const best = new Map<number, { v: number | null; normal: boolean; low: number | null }>()
  for (const p of d?.results ?? []) {
    // Sans vente récente : la carte est là, sans prix américain (le prix européen peut suffire)
    const v = sale(p)
    const normal = p.subTypeName === 'Normal'
    const cur = best.get(p.productId)
    if (!cur || (normal && !cur.normal) || (cur.v == null && !cur.normal && v)) best.set(p.productId, { v, normal, low: n(p.lowPrice) })
  }
  return best
}

/** La même rareté écrite autrement chez YGOPRODeck et chez TCGplayer. Le même que dans src/lib/ygo.ts. */
const RARITY: Record<string, string> = { "collector's rare": "prismatic collector's rare", 'ultimate rare': 'prismatic ultimate rare', "ultra rare (pharaoh's rare)": "ultra pharaoh's rare", starfoil: 'starfoil rare', 'short print': 'common', 'super short print': 'common' }
const sameRarity = (a = '', b = '') => { const f = (s: string) => s.trim().toLowerCase().replace(/’/g, "'"); return f(a) === f(b) || RARITY[f(a)] === f(b) }
/** Les versions tamponnées passent après la normale, puis par nom : le même ordre que dans l'appli (src/lib/ygo.ts). */
const ygoStamp = (name: string) => (/\((judge|regional qualifier) stamp\)/i.test(name) ? 1 : 0)
type YRow = { id: number; num: string; r?: string }
/** La carte TCGplayer d'une impression Yu-Gi-Oh! (numéro et rareté) ; plusieurs raretés et aucune n'est la bonne : pas de carte au hasard. Comme tpFor dans src/lib/ygo.ts. */
export function ygoRow(rows: YRow[], number: string, rarity: string): YRow | null {
  const end = (x: string) => x.toUpperCase().replace(/^[A-Z0-9]+-[A-Z]*/, '') || x.toUpperCase()
  const same = rows.filter(x => end(x.num) === end(number))
  return same.find(x => x.r?.toLowerCase() === rarity.toLowerCase()) ?? same.find(x => sameRarity(rarity, x.r)) ?? (same.length === 1 ? same[0] : null)
}
/** « 2 », « 3 » ou « New artwork » à la place de la rareté : la version la moins chère de ce numéro. Comme dans src/lib/ygo.ts. */
const oddRow = (rows: YRow[], c: Card, best: Map<number, { v: number | null }>) => {
  const end = (x: string) => x.replace(/^[A-Z0-9]+-[A-Z]*/i, '')
  return /~(\d|new artwork)$/i.test(c.id) ? rows.filter(x => end(x.num) === end(c.number!) && best.get(x.id)?.v).sort((a, b) => best.get(a.id)!.v! - best.get(b.id)!.v!)[0] : undefined
}
async function ygoPrices(cards: Card[], out: Map<string, P>) {
  const names = ((await get('https://tcgcsv.com/tcgplayer/2/groups').catch(() => null))?.results ?? []) as { groupId: number; name: string }[]
  const low = (s: string) => s.trim().toLowerCase(), short = (s: string) => low(s).replace(/^the /, ''), eu = await euTable('yugioh')
  // Les extensions qui n'ont pas le même nom des deux côtés (scripts/ygo-groupes.py)
  const alias = (await get(`${SITE}/data/ygo-groupes.json`).catch(() => null)) as Record<string, number[]> | null
  const sets = new Map<string, Card[]>()
  for (const c of cards) sets.set(c.setId, [...(sets.get(c.setId) ?? []), c])
  await pool([...sets.entries()], 6, async ([set, list]) => {
    const g = names.find(x => low(x.name) === low(set)) ?? names.find(x => short(x.name) === short(set))
    const ids: number[] = g ? [g.groupId] : alias?.[set.trim()] ?? []
    if (!ids.length) return
    const got = await Promise.all(ids.map(async i => ({ prod: await get(`https://tcgcsv.com/tcgplayer/2/${i}/products`), best: await groupPrices(`2/${i}`) })))
    const best = new Map(got.flatMap(x => [...x.best]))
    const rows = (got.flatMap(x => x.prod?.results ?? []) as { productId: number; name: string; extendedData: { name: string; value: string }[] }[]).sort((a, b) => ygoStamp(a.name) - ygoStamp(b.name) || a.name.localeCompare(b.name)).flatMap(p => {
      const ext = (k: string) => p.extendedData.find(e => e.name === k)?.value, num = ext('Number')
      return num ? [{ id: p.productId, num, r: ext('Rarity') }] : []
    })
    for (const c of list) {
      const id = c.id.startsWith('tcg-') ? Number(c.id.slice(4)) : c.id.includes('~') && c.number ? (ygoRow(rows, c.number, c.id.slice(c.id.indexOf('~') + 1)) ?? oddRow(rows, c, best))?.id : undefined
      const b = id ? best.get(id) : undefined
      const p = b && euP(eu?.[id!], b.v, false)
      if (p) out.set(c.key, p)
    }
  })
}

/** Les prix européens du jour, lus une seule fois par jeu. */
const eus = new Map<string, Promise<Record<string, CmRow> | null>>()
const euTable = (game: string) => { let t = eus.get(game); if (!t) eus.set(game, t = cmPrices(game)); return t }
/** Le prix européen d'une carte, sinon le prix américain : le même choix que euPrice dans src/lib/euPrices.ts. */
export function euP(row: CmRow | undefined, usd: number, foil: boolean, jp?: boolean, usLow?: number | null): P
export function euP(row: CmRow | undefined, usd: number | null, foil: boolean, jp?: boolean, usLow?: number | null): P | null
export function euP(row: CmRow | undefined, usd: number | null, foil: boolean, jp?: boolean, usLow?: number | null): P | null {
  const k = foil ? 6 : 0, f = (i: number) => n(row?.[k + i])
  const p = row && pokeEur(jp ? 'jp' : 'eu', { avg: f(0), avg30: f(1), trend: f(2), avg7: f(3), low: f(4), avg1: f(5) }, { marketPrice: usd ?? undefined, ...(jp && usLow ? { lowPrice: usLow } : {}) })
  return p && !p.us ? { v: p.v, cur: 'EUR', raw: p.m, ...(p.doubt ? { doubt: true } : {}) } : usd == null ? null : { v: usd, cur: 'USD' }
}

/** Produits fermés : catégorie TCGplayer → jeu relié à Cardmarket. Le même que BOX_GAME dans src/lib/euPrices.ts. */
export const BOX_GAME: Record<number, string> = { 3: 'pokemon', 68: 'onepiece', 71: 'lorcana', 2: 'yugioh', 1: 'magic', 89: 'riftbound', 63: 'digimon', 86: 'gundam', 80: 'dbfw', 79: 'swu', 62: 'fab', 24: 'fftcg', 85: 'pokemonjp' }
/** Le prix d'un produit fermé : le même calcul que boxPrice dans src/lib/priceAvg.ts. */
export function boxP(row: CmRow | undefined, usd: number): P
export function boxP(row: CmRow | undefined, usd: number | null): P | null
export function boxP(row: CmRow | undefined, usd: number | null): P | null {
  const a = n(row?.[0]), t = n(row?.[2])
  if (!a && !t) return usd == null ? null : { v: usd, cur: 'USD' }
  const v = a && t && Math.max(a / t, t / a) > 1.5 ? (usd == null ? (a + t) / 2 : [a, t, usd * USD_TO_EUR].sort((x, y) => x - y)[1]) : (t ?? a)!
  return { v: Math.round(v * 100) / 100, cur: 'EUR' }
}

/** Le scellé suivi et toutes les cartes des classeurs suivis (jeux TCGplayer) : un fichier de prix par extension. */
export async function extraPrices(followed: { game: string; setId: string }[], sealed: string[]): Promise<Map<string, P>> {
  const out = new Map<string, P>()
  const want = new Map<string, { games: Set<string>; products: Set<number> }>()
  const slot = (k: string) => { let x = want.get(k); if (!x) want.set(k, x = { games: new Set(), products: new Set() }); return x }
  for (const f of followed) { const k = tcgGroup(f.game, f.setId); if (k) slot(k).games.add(f.game) }
  for (const src of sealed) { const m = /^(\d+\/\d+)\/(\d+)$/.exec(src); if (m) slot(m[1]).products.add(Number(m[2])) }
  await pool([...want.entries()].slice(0, 300), 6, async ([k, w]) => {
    const box = w.products.size && BOX_GAME[+k.split('/')[0]] ? await euTable(`scelle-${BOX_GAME[+k.split('/')[0]]}`) : null
    const best = await groupPrices(k), eu = new Map(await Promise.all([...w.games].map(async g => [g, await euTable(g)] as const)))
    for (const [id, { v, normal }] of best) {
      for (const g of w.games) { const p = euP(eu.get(g)?.[id], v, !FLAT.has(g) && !normal, g === 'pokemonjp'); if (p) out.set(`${g}:${id}`, p) }
      const b = w.products.has(id) ? boxP(box?.[id], v) : null
      if (b) out.set(`sealed:${k}/${id}`, b)
    }
    // Un produit sans aucun chiffre américain : le prix européen seul, comme dans l'appli
    for (const id of w.products) if (!best.has(id)) { const b = boxP(box?.[id], null); if (b) out.set(`sealed:${k}/${id}`, b) }
  })
  return out
}

/** Les cartes du Marché, suivies chaque jour même si personne ne les possède :
 *  Pokémon (cartes rares des 16 dernières extensions, comme src/lib/market.ts),
 *  One Piece et Riftbound (les 15 plus chères des 4 dernières extensions, comme le Marché de l'appli). */
const RARES = ['Illustration spéciale rare', 'Méga Hyper Rare', 'Hyper rare', 'Magnifique rare']
export async function marketCards(): Promise<Card[]> {
  const out: Card[] = []
  const blank = { name: '', image: '' }
  try {
    const sets = ((await get('https://api.tcgdex.net/v2/fr/sets')) ?? []) as { id: string }[] // de la plus ancienne à la plus récente
    const order = new Map(sets.map((x, i) => [x.id, i]))
    const lists = await Promise.all(RARES.map(r => get(`https://api.tcgdex.net/v2/fr/cards?rarity=eq:${encodeURIComponent(r)}`).catch(() => null)))
    const setOf = (id: string) => id.slice(0, id.lastIndexOf('-'))
    const ids = [...new Set(lists.flatMap(l => (Array.isArray(l) ? l : []) as { id: string }[]).map(c => c.id))]
    const recent = new Set([...new Set(ids.map(setOf))].sort((a, b) => (order.get(b) ?? -1) - (order.get(a) ?? -1)).slice(0, 16))
    for (const id of ids) if (recent.has(setOf(id))) out.push({ key: `pokemon:${id}`, game: 'pokemon', id, setId: setOf(id), ...blank })
  } catch { /* TCGdex en panne : on garde le reste */ }
  const today = new Date().toISOString().slice(0, 10)
  for (const game of ['onepiece', 'riftbound']) {
    try {
      const cat = TCG[game]
      const groups = (((await get(`https://tcgcsv.com/tcgplayer/${cat}/groups`))?.results ?? []) as { groupId: number; publishedOn: string }[])
        .filter(g => g.publishedOn.slice(0, 10) <= today).sort((a, b) => b.groupId - a.groupId).slice(0, 4)
      for (const g of groups) {
        const [prod, pr] = await Promise.all([get(`https://tcgcsv.com/tcgplayer/${cat}/${g.groupId}/products`), get(`https://tcgcsv.com/tcgplayer/${cat}/${g.groupId}/prices`)])
        const isCard = new Set(((prod?.results ?? []) as { productId: number; extendedData: { name: string }[] }[])
          .filter(p => p.extendedData.some(e => e.name === 'Number' || e.name === 'Rarity')).map(p => p.productId))
        const best = new Map<number, number>()
        for (const p of (pr?.results ?? []) as { productId: number; marketPrice: number | null }[]) {
          const v = n(p.marketPrice)
          if (v && isCard.has(p.productId)) best.set(p.productId, Math.max(best.get(p.productId) ?? 0, v))
        }
        for (const [id] of [...best.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15)) out.push({ key: `${game}:${id}`, game, id: String(id), setId: String(g.groupId), ...blank })
      }
    } catch { /* TCGCSV en panne : on garde le reste */ }
  }
  return out
}

const eur = (v: number) => v.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })
const link = (c: Card) => `${SITE}/carte/${c.game}/${encodeURIComponent(c.setId)}/${encodeURIComponent(c.id)}`

const sub = (c: Card) => [c.setName, c.number && `n° ${c.number}`].filter(Boolean).join(', ')
const STOP = 'Tu reçois cet e-mail parce que tu as coché « Me prévenir par e-mail » dans Cardora. Pour arrêter, décoche-le dans '

export function mailHtml(hits: { card: Card; price: number; target: number }[]) {
  const one = hits.length === 1, t = one ? 'Une carte de tes envies est à ton prix' : `${hits.length} cartes de tes envies sont à ton prix`
  return shell({
    name: t, peek: hits.slice(0, 3).map(h => `${esc(h.card.name)}, ${eur(h.price)}`).join('. '),
    body: title(t) + SPACE + cards(hits.map(h => ({ name: h.card.name, sub: sub(h.card), price: eur(h.price), note: `Tu la voulais à ${eur(h.target)}`, href: link(h.card), image: h.card.image })))
      + (one ? button('Voir la carte', link(hits[0].card)) : button('Voir mes envies', `${SITE}/envies`)),
    foot: `Prix du jour (Cardmarket, ou TCGplayer converti en euros). Ce n'est pas un conseil d'achat : vérifie l'offre avant d'acheter.<br><br>${STOP}Investir, Mes envies.`,
  })
}

/** Garde les `n` premiers prix suivis : les envies d'abord, les plus anciennes en premier. Sans alerte dans la formule, pas non plus de « carte qui flambe ». */
export function keepAlerts(d: Data, n: number): Data {
  if (n === Infinity) return d
  const wish = Object.entries(d.wish ?? {}).filter(([, w]) => w.target != null).sort((a, b) => (a[1].addedAt ?? 0) - (b[1].addedAt ?? 0)).slice(0, n)
  let left = n - wish.length
  const owned = n === 0 ? [] : Object.entries(d.owned ?? {}).map(([k, o]) => [k, o.sell != null && o.sell > 0 && left-- <= 0 ? { ...o, sell: null } : o] as const)
  return { ...d, wish: Object.fromEntries(wish), owned: Object.fromEntries(owned) }
}

/** Même règle que l'appli (src/lib/sellAlerts.ts) : +25 % sur la moyenne 30 jours, et au moins 5 €. */
export const HOT_PCT = 25, HOT_MIN = 5
export type SellHit = { card: Card; price: number; target: number | null; hot: number | null }

/**
 * Ce que vaut l'exemplaire de la personne, à partir du prix du matin : sa version, sa langue et son état, comme unitValue dans src/lib/store.ts.
 * Sans ça, une carte abîmée déclenchait « ton prix est atteint » au prix d'une carte neuve.
 * L'écart entre versions (Reverse, Holo…) vient du dernier prix vu dans l'appli.
 */
export function ownValue(o: Own, eur: number | null): number | null {
  const qty = o.qty ?? 1, g = o.grade?.value ?? null
  let raw = eur
  if (eur != null && qty > 0 && (o.copies?.length || o.lang)) {
    const l = copiesOf({ ...o, qty }, o.lang ?? 'fr'), card = o.card as unknown as Owned['card'], base = o.price?.value
    const one = (c: (typeof l)[number]) => {
      const by = o.price?.by?.[canonVersion(c.v)], v = by != null && base ? eur * by / base : eur
      return v * langRate(card, o.price, c.lang, v) * condRate(card, c.cond)
    }
    raw = l.reduce((k, c) => k + one(c) * c.qty, 0) / l.reduce((k, c) => k + c.qty, 0)
  }
  if (g == null) return raw
  // Un exemplaire gradé parmi d'autres : la moyenne, comme dans l'appli
  const n = Math.min(o.grade?.n ?? qty, qty)
  return n >= qty || raw == null ? g : (g * n + raw * (qty - n)) / qty
}

/** Les cartes d'une collection bonnes à vendre ce matin. `avg` = moyenne 30 jours en euros (si assez de relevés). */
export function sellHitsOf(owned: Own[], priceOf: (k: string) => number | null, avg: Map<string, number>): SellHit[] {
  const out: SellHit[] = []
  for (const o of owned) {
    if (!o?.card?.key) continue
    const graded = o.grade?.value ?? null
    const base = priceOf(o.card.key), v = ownValue(o, base)
    if (v == null) continue
    const target = o.sell != null && o.sell > 0 && v >= o.sell ? o.sell : null
    const a = graded == null ? avg.get(o.card.key) : undefined
    // La hausse se mesure sur le prix de la carte, pas sur celui de l'exemplaire
    const ch = a && base != null ? ((base - a) / a) * 100 : null
    const hot = ch != null && ch >= HOT_PCT && v >= HOT_MIN ? ch : null
    if (target != null || hot != null) out.push({ card: o.card, price: v, target, hot })
  }
  return out
}

const SPACE = '<tr><td style="height:24px;line-height:24px;font-size:0;">&nbsp;</td></tr>'

export function sellMailHtml(hits: SellHit[]) {
  const why = (h: SellHit) => [h.target != null ? `ton prix est atteint (tu visais ${eur(h.target)})` : '', h.hot != null ? `+${Math.round(h.hot)} % sur 30 jours` : ''].filter(Boolean).join(', ')
  const one = hits.length === 1, t = one ? 'Une de tes cartes est bonne à vendre' : `${hits.length} de tes cartes sont bonnes à vendre`
  return shell({
    name: t, peek: hits.slice(0, 3).map(h => `${esc(h.card.name)}, ${eur(h.price)}`).join('. '),
    body: title(t) + SPACE + cards(hits.map(h => ({ name: h.card.name, sub: sub(h.card), price: eur(h.price), note: up(why(h)), href: link(h.card), image: h.card.image })))
      + (one ? button('Voir la carte', link(hits[0].card)) : button('Voir dans Cardora', `${SITE}/investir`)),
    foot: `Prix du jour (Cardmarket, ou TCGplayer converti en euros). Ce n'est pas un conseil de vente : vérifie les offres avant de vendre.<br><br>${STOP}Investir.`,
  })
}
const up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export async function GET(req: Request) {
  const env = process.env
  const key = env.SUPABASE_SECRET_KEY, cron = env.CRON_SECRET
  if (!key || !cron) return Response.json({ error: 'Réglages manquants dans Vercel' }, { status: 500 })
  if (req.headers.get('authorization') !== `Bearer ${cron}`) return Response.json({ error: 'Non autorisé' }, { status: 401 })
  // La clé publique ne voit aucune collection (RLS) : on le dit clairement au lieu de ne rien faire
  if (!key.startsWith('sb_secret_') && !key.startsWith('eyJ')) {
    console.log('Cardora matin : SUPABASE_SECRET_KEY n’est pas une clé secrète (elle doit commencer par sb_secret_)')
    return Response.json({ error: 'SUPABASE_SECRET_KEY doit être la clé secrète (sb_secret_…)' }, { status: 500 })
  }

  const h: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' }
  if (key.startsWith('eyJ')) h.Authorization = `Bearer ${key}`
  const sb = async (path: string, init?: RequestInit) => {
    const r = await fetch(`${SB}${path}`, { ...init, headers: { ...h, ...(init?.headers as Record<string, string>) } })
    if (!r.ok) throw new Error(`Supabase ${r.status} ${await r.text()}`)
    return r.status === 204 || r.status === 201 ? null : r.json()
  }

  // 0. Un signalement resté en attente (l'envoi immédiat a raté)
  const signals = await sendSignals(env).catch(() => null)

  // 1. Toutes les cartes possédées ou voulues, chez tout le monde
  const cols = (await sb(`/rest/v1/collections?select=user_id,data`)) as { user_id: string; data: Data }[]
  const cards = new Map<string, Card>()
  for (const c of cols) {
    for (const o of Object.values(c.data?.owned ?? {})) if (o?.card?.key) cards.set(o.card.key, o.card)
    for (const w of Object.values(c.data?.wish ?? {})) if (w?.card?.key) cards.set(w.card.key, w.card)
  }
  const mine = cards.size
  for (const c of await marketCards()) if (!cards.has(c.key)) cards.set(c.key, c)
  const prices = await pricesNow([...cards.values()])
  // Le scellé suivi et les classeurs suivis entiers (jeux TCGplayer) : pour les moyennes 7 et 30 jours de l'appli
  const followed = cols.flatMap(c => c.data?.followed ?? [])
  const sealedSrc = [...new Set(cols.flatMap(c => (c.data?.sealed ?? []).map(x => x?.src).filter((x): x is string => !!x)))]
  const extra = await extraPrices(followed, sealedSrc).catch(() => new Map<string, P>())
  for (const [k, p] of extra) if (!prices.has(k)) prices.set(k, p)

  // 2. Un point par carte pour aujourd'hui (heure de Paris), remplacé s'il existe déjà
  const d = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' })
  const rows = [...prices.entries()].map(([card_key, p]) => ({ card_key, d, v: Math.round((p.raw ?? p.v) * 100) / 100, cur: p.cur }))
  for (const part of chunks(rows, 500)) {
    await sb(`/rest/v1/price_history?on_conflict=card_key,d`, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(part) })
  }

  // 3. Alertes par e-mail (seulement si Brevo est réglé)
  const brevo = env.BREVO_API_KEY, from = env.ALERT_FROM
  const asked = cols.filter(c => c.data?.alerts?.email)
  let mails = 0
  if (brevo && from && asked.length) {
    const users = (await sb(`/auth/v1/admin/users?per_page=1000`)) as { users: { id: string; email?: string }[] }
    const mailOf = new Map(users.users.map(u => [u.id, u.email]))
    const sentRows = (await sb(`/rest/v1/alert_sent?select=user_id,card_key,target`)) as { user_id: string; card_key: string; target: number }[]
    const sent = new Set(sentRows.map(r => `${r.user_id}|${r.card_key}|${Number(r.target)}`))

    // Moyennes 30 jours (en euros) des cartes possédées par les personnes qui veulent des e-mails, pour repérer celles qui flambent
    const avg = new Map<string, number>()
    const ownedKeys = [...new Set(asked.flatMap(c => Object.values(c.data.owned ?? {}).map(o => o?.card?.key).filter((k): k is string => !!k)))]
    const from30 = new Date(Date.now() - 30 * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' })
    for (const part of chunks(ownedKeys, 80)) {
      try {
        const list = part.map(k => `"${k.replace(/"/g, '')}"`).join(',')
        const hist = (await sb(`/rest/v1/price_history?select=card_key,v,cur&d=gte.${from30}&d=lt.${d}&card_key=in.(${encodeURIComponent(list)})`)) as { card_key: string; v: number; cur: 'EUR' | 'USD' }[]
        const acc = new Map<string, number[]>()
        // Seulement les relevés dans la même monnaie : une carte dont la source a changé n'a pas « flambé »
        for (const r of hist) if (r.cur === prices.get(r.card_key)?.cur) acc.set(r.card_key, [...(acc.get(r.card_key) ?? []), eurOf({ v: Number(r.v), cur: r.cur })])
        // Au moins 10 relevés, et un prix du jour sûr : sinon la hausse n'en est peut-être pas une
        for (const [k, l] of acc) if (l.length >= 10 && !SOLD[k.replace(/^pokemon:/, '')] && !prices.get(k)?.doubt) { const p = prices.get(k); avg.set(k, (l.reduce((n, x) => n + x, 0) / l.length) * (p?.raw ? p.v / p.raw : 1)) }
      } catch { /* sans historique, pas d'alerte « flambe » pour ces cartes */ }
    }
    const priceOf = (k: string) => { const p = prices.get(k); return p ? eurOf(p) : null }

    // Formules ouvertes : le nombre de prix suivis dépend de l'abonnement (aucun, 5 ou tous)
    const plans = stripeKey(env) ? ((await sb(`/rest/v1/plus?select=user_id,tier,until`).catch(() => null)) as { user_id: string; tier: Tier; until: string | null }[] | null) : null
    const room = (user: string) => { if (!plans) return Infinity; const p = plans.find(x => x.user_id === user); return RIGHTS[p?.until && Date.parse(p.until) > Date.now() ? p.tier : 'free'].alerts }

    for (const col of asked) {
      const email = mailOf.get(col.user_id)
      if (!email) continue
      col.data = keepAlerts(col.data, room(col.user_id))

      // Cartes bonnes à vendre : un e-mail à part. Une même raison ne repart pas tant qu'elle reste vraie.
      const owned = Object.values(col.data.owned ?? {})
      const sh = sellHitsOf(owned, priceOf, avg)
      const tagsNow = new Set<string>()
      const fresh: SellHit[] = []
      for (const h of sh) {
        const tags = [h.target != null ? `vente:${h.card.key}|${Number(h.target)}` : '', h.hot != null ? `flambe:${h.card.key}|0` : ''].filter(Boolean)
        tags.forEach(t => tagsNow.add(t))
        if (tags.some(t => !sent.has(`${col.user_id}|${t}`))) fresh.push(h)
      }
      // Ce qui n'est plus vrai pourra repartir plus tard
      for (const r of sentRows) {
        if (r.user_id !== col.user_id || !/^(vente|flambe):/.test(r.card_key)) continue
        if (!tagsNow.has(`${r.card_key}|${Number(r.target)}`)) await sb(`/rest/v1/alert_sent?user_id=eq.${col.user_id}&card_key=eq.${encodeURIComponent(r.card_key)}&target=eq.${Number(r.target)}`, { method: 'DELETE' })
      }
      if (fresh.length) {
        const r = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: { 'api-key': brevo, 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            sender: { name: 'Cardora', email: from }, to: [{ email }],
            subject: fresh.length === 1 ? `${fresh[0].card.name} est bonne à vendre (${eur(fresh[0].price)})` : `${fresh.length} de tes cartes sont bonnes à vendre`,
            htmlContent: sellMailHtml(fresh),
          }),
        })
        if (r.ok) {
          mails++
          const rows = fresh.flatMap(h => [
            ...(h.target != null ? [{ user_id: col.user_id, card_key: `vente:${h.card.key}`, target: h.target }] : []),
            ...(h.hot != null ? [{ user_id: col.user_id, card_key: `flambe:${h.card.key}`, target: 0 }] : []),
          ])
          await sb(`/rest/v1/alert_sent`, { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(rows) })
        }
      }

      const wishes = Object.values(col.data.wish ?? {}).filter(w => w.target != null && w.card?.key)
      if (!wishes.length) continue
      const hits: { card: Card; price: number; target: number }[] = []
      const back: string[] = []
      for (const w of wishes) {
        const p = prices.get(w.card.key)
        if (!p) continue
        const v = eurOf(p)
        const tag = `${col.user_id}|${w.card.key}|${Number(w.target)}`
        if (v <= w.target!) { if (!sent.has(tag)) hits.push({ card: w.card, price: v, target: w.target! }) }
        else if (sent.has(tag)) back.push(w.card.key) // repassée au-dessus : elle pourra repartir
      }
      for (const k of back) await sb(`/rest/v1/alert_sent?user_id=eq.${col.user_id}&card_key=eq.${encodeURIComponent(k)}`, { method: 'DELETE' })
      if (!hits.length) continue

      const r = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': brevo, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          sender: { name: 'Cardora', email: from }, to: [{ email }],
          subject: hits.length === 1 ? `${hits[0].card.name} est à ton prix (${eur(hits[0].price)})` : `${hits.length} cartes de tes envies sont à ton prix`,
          htmlContent: mailHtml(hits),
        }),
      })
      if (!r.ok) continue
      mails++
      await sb(`/rest/v1/alert_sent`, {
        method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: JSON.stringify(hits.map(x => ({ user_id: col.user_id, card_key: x.card.key, target: x.target }))),
      })
    }
  }
  const result = { signals, collections: cols.length, cards: mine, market: cards.size - mine, priced: prices.size, extra: extra.size, day: d, alerts: brevo && from ? mails : 'Brevo pas réglé' }
  console.log('Cardora matin :', JSON.stringify(result))
  return Response.json(result)
}
