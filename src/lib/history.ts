import { supabase } from './supabase'
import { isSold } from './priceAvg'
import { getState, updatePrices, updateSealedAvg, USD_TO_EUR } from './store'
import type { Price } from './types'

/** Un prix relevé par Cardora un matin (table price_history). */
export interface Pt { d: string; v: number; cur: string }

const DAY = 864e5
const at = (d: string) => Date.parse(d + 'T12:00:00Z')

/** Moyennes 7 et 30 jours tirées de nos propres relevés, pour les cartes dont la source n'en donne pas.
 *  7 jours : au moins 4 relevés et 5 jours d'écart. 30 jours : au moins 8 relevés et 14 jours d'écart
 *  (sinon le chiffre ne veut rien dire, et on ne montre rien). */
export function averages(pts: Pt[], cur: string, today = Date.now()): { avg7: number | null; avg30: number | null } {
  const l = pts.filter(p => p.cur === cur && Number.isFinite(p.v) && p.v > 0 && today - at(p.d) <= 31 * DAY).sort((a, b) => a.d.localeCompare(b.d))
  const mean = (x: Pt[]) => x.reduce((n, p) => n + p.v, 0) / x.length
  const r2 = (v: number) => Math.round(v * 100) / 100
  const span = (x: Pt[]) => (x.length ? (today - at(x[0].d)) / DAY : 0)
  const w7 = l.filter(p => today - at(p.d) <= 6.5 * DAY)
  return {
    avg7: w7.length >= 4 && span(l) >= 5 ? r2(mean(w7)) : null,
    avg30: l.length >= 8 && span(l) >= 14 ? r2(mean(l)) : null,
  }
}

const sealedKey = (src: string) => `sealed:${src}`

/** Complète les cartes et le scellé sans moyennes (One Piece, Lorcana, Magic, scellé…) avec nos relevés du matin. */
export async function fillFromHistory(): Promise<void> {
  const s = getState()
  const cards = Object.values(s.owned).filter(o => o.price?.value != null && !isSold(o.price) && (o.price.avg30 == null || o.price.avg7 == null))
  const sealed = (s.sealed ?? []).filter(x => x.src)
  const keys = [...cards.map(o => o.card.key), ...sealed.map(x => sealedKey(x.src!))]
  if (!keys.length) return
  const since = new Date(Date.now() - 31 * DAY).toISOString().slice(0, 10)
  const by = new Map<string, Pt[]>()
  for (let i = 0; i < keys.length; i += 100) {
    const { data, error } = await supabase.from('price_history').select('card_key,d,v,cur').in('card_key', keys.slice(i, i + 100)).gte('d', since).limit(5000)
    if (error) return
    for (const r of data ?? []) { const k = r.card_key as string; by.set(k, [...(by.get(k) ?? []), { d: r.d as string, v: Number(r.v), cur: r.cur as string }]) }
  }
  const found: Record<string, Price> = {}
  for (const o of cards) {
    const a = averages(by.get(o.card.key) ?? [], o.price!.currency)
    if (a.avg30 == null && a.avg7 == null) continue
    found[o.card.key] = { ...o.price!, avg30: o.price!.avg30 ?? a.avg30, avg7: o.price!.avg7 ?? a.avg7 }
  }
  if (Object.keys(found).length) updatePrices(found)
  const { euroSealed } = await import('./tcg'), euro = await euroSealed(sealed.map(x => x.src!))
  const sAvg: Record<string, { avg7: number | null; avg30: number | null }> = {}
  for (const x of sealed) {
    // Passé au prix européen : les moyennes d'avant, en dollars, sont oubliées
    const eur = euro.has(x.src!), rate = eur ? 1 : USD_TO_EUR, a = averages(by.get(sealedKey(x.src!)) ?? [], eur ? 'EUR' : 'USD')
    if (eur || a.avg30 != null || a.avg7 != null) sAvg[x.id] = { avg7: a.avg7 && Math.round(a.avg7 * rate * 100) / 100, avg30: a.avg30 && Math.round(a.avg30 * rate * 100) / 100 }
  }
  if (Object.keys(sAvg).length) updateSealedAvg(sAvg)
}
