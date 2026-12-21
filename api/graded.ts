/**
 * Cardora : prix des cartes gradées Pokémon (PSA, CGC, BGS, SGC… par note), d'après les vraies ventes eBay,
 * fournis par Pokémon Price Tracker (formule gratuite : 100 crédits par jour, 2 crédits par carte).
 * Toujours limit=1 : sans lui, la demande est comptée pour 50 cartes (100 crédits, toute la journée).
 * GET /api/graded?tp=<numéro du produit TCGplayer>
 * Chaque carte est gardée 5 jours dans la table graded_prices, et on ne fait pas plus de 45 demandes par jour
 * pour ne jamais dépasser la formule gratuite.
 *
 * Réglages Vercel : PPT_API_KEY (clé Pokémon Price Tracker), SUPABASE_SECRET_KEY.
 */
export const maxDuration = 20

const SB = 'https://rjnodshmmhdkfskmqwbf.supabase.co'
const KEEP = 5 * 864e5
const PER_DAY = 45

type Grade = { median: number; count: number; last?: string }
const n = (v: unknown): number | null => { const x = Number(v); return Number.isFinite(x) && x > 0 ? x : null }

/** « psa10 » → « PSA 10 », « bgs9_5 » ou « bgs95 » → « BGS 9.5 » */
export function gradeName(k: string): string | null {
  const m = /^(psa|cgc|bgs|sgc|tag|ace|pca|beckett)[\s_-]?(\d{1,2})(?:[._]?(5))?$/i.exec(k)
  if (!m) return null
  const co = m[1].toLowerCase() === 'beckett' ? 'BGS' : m[1].toUpperCase()
  let num = m[2]
  if (!m[3] && num.length === 2 && num !== '10') num = `${num[0]}.${num[1]}` // « 95 » = 9.5
  return `${co} ${m[3] ? `${num}.5` : num}`
}

export function parseGraded(body: unknown): Record<string, Grade> {
  const root = (body as { data?: unknown })?.data
  const card = (Array.isArray(root) ? root[0] : root) as { ebay?: { salesByGrade?: Record<string, Record<string, unknown>> } } | undefined
  const out: Record<string, Grade> = {}
  for (const [k, v] of Object.entries(card?.ebay?.salesByGrade ?? {})) {
    const name = gradeName(k)
    const median = n(v?.medianPrice) ?? n(v?.averagePrice) ?? n(v?.median)
    if (!name || median == null) continue
    out[name] = { median, count: Number(v?.count ?? 0) || 0, last: typeof v?.lastSaleDate === 'string' ? v.lastSaleDate.slice(0, 10) : undefined }
  }
  return out
}

export async function GET(req: Request) {
  const tp = new URL(req.url).searchParams.get('tp') ?? ''
  if (!/^\d{1,9}$/.test(tp)) return Response.json({ error: 'Numéro de carte manquant' }, { status: 400 })
  const key = process.env.SUPABASE_SECRET_KEY, ppt = process.env.PPT_API_KEY
  if (!key) return Response.json({ grades: null, missing: true })
  const h: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' }
  if (key.startsWith('eyJ')) h.Authorization = `Bearer ${key}`
  const cache = { 'Cache-Control': 'public, max-age=3600, s-maxage=21600' }

  const rows = await fetch(`${SB}/rest/v1/graded_prices?tp=eq.${tp}&select=data,fetched_at`, { headers: h }).then(r => (r.ok ? r.json() : [])).catch(() => []) as { data: Record<string, Grade>; fetched_at: string }[]
  const old = rows[0]
  if (old && Date.now() - Date.parse(old.fetched_at) < KEEP) return Response.json({ grades: old.data, at: old.fetched_at }, { headers: cache })
  if (!ppt) return Response.json({ grades: old?.data ?? null, at: old?.fetched_at, missing: true })

  // Pas plus de PER_DAY demandes par jour (formule gratuite)
  const today = new Date().toISOString().slice(0, 10)
  const cnt = await fetch(`${SB}/rest/v1/graded_prices?fetched_at=gte.${today}&select=tp`, { headers: { ...h, Prefer: 'count=exact', Range: '0-0' } })
  const used = Number(cnt.headers.get('content-range')?.split('/')[1] ?? 0)
  if (used >= PER_DAY) return Response.json({ grades: old?.data ?? null, at: old?.fetched_at, limit: true })

  const r = await fetch(`https://www.pokemonpricetracker.com/api/v2/cards?tcgPlayerId=${tp}&limit=1&includeEbay=true`, { headers: { Authorization: `Bearer ${ppt}`, Accept: 'application/json' } })
  if (!r.ok) {
    console.log('Cardora gradées : Pokémon Price Tracker a répondu', r.status)
    return Response.json({ grades: old?.data ?? null, at: old?.fetched_at, error: r.status === 429 ? 'limit' : 'source' })
  }
  const grades = parseGraded(await r.json())
  const at = new Date().toISOString()
  await fetch(`${SB}/rest/v1/graded_prices?on_conflict=tp`, { method: 'POST', headers: { ...h, Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ tp: Number(tp), data: grades, fetched_at: at }) }).catch(() => {})
  return Response.json({ grades, at }, { headers: cache })
}
