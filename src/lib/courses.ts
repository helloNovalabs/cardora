import { supabase } from './supabase'
import { USD_TO_EUR } from './store'
import type { Position } from './portfolio'
import { euroSealed } from './tcg'

/** Le cours d'une carte sur 30 jours, en euros : un point par jour relevé, puis le prix du jour. */
export type Course = number[]
type Row = { card_key: string; d: string; v: number | string; cur: string }

export const courseKey = (p: Position) => (p.kind === 'graded' ? null : p.card ? p.card.key : p.sealed?.src ? `sealed:${p.sealed.src}` : null)
/** Les produits fermés au prix européen, connus après loadCourses. */
let euro = new Set<string>()
/** La monnaie des relevés : celle du prix de la carte ou du produit. */
const curOf = (p: Position) => (p.sealed ? (euro.has(p.sealed.src ?? '') ? 'EUR' : 'USD') : p.owned?.price?.currency ?? 'EUR')

/**
 * De quoi dessiner la petite courbe d'une ligne. Les relevés du matin d'abord (au moins 5 jours),
 * sinon les moyennes du mois et de la semaine données par le marché. Rien d'inventé : sans l'un ni l'autre, pas de courbe.
 */
export function courseOf(p: Position, rows: Row[] = []): Course | null {
  const now = p.sealed ? p.sealed.value : p.owned?.price?.value ?? null
  if (now == null || now <= 0 || p.kind === 'graded') return null
  const cur = curOf(p), eur = cur === 'USD' ? USD_TO_EUR : 1, k = p.sealed ? 1 : p.owned?.price?.k ?? 1
  // Le scellé est déjà gardé en euros ; une carte garde la monnaie de sa source
  const last = p.sealed ? now : now * eur
  const pts = rows.filter(r => r.cur === cur && Number(r.v) > 0).sort((a, b) => a.d.localeCompare(b.d)).map(r => Number(r.v) * eur * k)
  if (pts.length >= 5) return [...pts, last]
  const src = p.sealed ?? p.owned?.price, avg = [src?.avg30, src?.avg7].filter((v): v is number => v != null && v > 0).map(v => (p.sealed ? v : v * eur))
  return avg.length ? [...avg, last] : null
}

const got = new Map<string, Row[]>()
/** Lit les relevés des lignes visibles. La base répond 1 000 lignes au plus : 30 cartes sur 31 jours à la fois. */
export async function loadCourses(list: Position[]): Promise<void> {
  const keys = [...new Set(list.map(courseKey).filter((k): k is string => !!k && !got.has(k)))]
  euro = await euroSealed(list.flatMap(p => (p.sealed?.src ? [p.sealed.src] : []))).then(s => new Set([...euro, ...s]))
  const since = new Date(Date.now() - 31 * 864e5).toISOString().slice(0, 10)
  for (let i = 0; i < keys.length; i += 30) {
    const part = keys.slice(i, i + 30)
    const { data, error } = await supabase.from('price_history').select('card_key,d,v,cur').in('card_key', part).gte('d', since).limit(1000)
    if (error) return
    for (const k of part) got.set(k, [])
    for (const r of (data ?? []) as Row[]) got.get(r.card_key)?.push(r)
  }
}
export const rowsOf = (p: Position) => got.get(courseKey(p) ?? '') ?? []

export type Per = '7' | '30' | 'achat'
/** Une variation : en %, et en euros sur tout ce que je possède de cette carte. */
export function moveOf(p: Position, per: Per): { pct: number; eur: number } | null {
  if (per === 'achat') return p.gain != null && p.pct != null ? { pct: p.pct, eur: p.gain } : null
  const src = p.sealed ?? p.owned?.price, now = p.sealed ? (p.sealed.src ? p.sealed.value : null) : p.owned?.price?.value, avg = per === '7' ? src?.avg7 : src?.avg30
  if (p.kind === 'graded' || now == null || !avg) return null
  const pct = ((now - avg) / avg) * 100
  return pct <= -100 ? null : { pct, eur: p.value - p.value / (1 + pct / 100) }
}
