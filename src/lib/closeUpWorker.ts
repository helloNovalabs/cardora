/** La comparaison de près travaille à part, pour que la caméra reste fluide. */
import { align, CH, CW, fitOf, flatten, gray, judgePrints, sameness, symbolSeen, type Fit, type Gray } from './closeUp'
import type { Place } from './eye'

let photo: Gray | null = null, fit: Fit | null = null
/** La photo redressée, calée sur chaque image */
const flats = new Map<string, Gray>()
const flat = (key: string) => { let f = flats.get(key); if (!f) { f = flatten(photo!, align(photo!, fit!, refs.get(key)!, false).fit, CW, CH); flats.set(key, f) } return f }
const refs = new Map<string, Gray>()
export type Job = { id: number } & ({ op: 'photo'; px: ArrayBuffer; w: number; h: number } | { op: 'ref'; key: string; px: ArrayBuffer } | { op: 'align'; places: { key: string; at: Place; k: number }[] } | { op: 'judge'; keys: string[] } | { op: 'symbol'; key: string } | { op: 'same'; key: string })
self.onmessage = (e: MessageEvent<Job>) => {
  const m = e.data
  let out: unknown = null
  if (m.op === 'photo') { photo = gray(new Uint8ClampedArray(m.px), m.w, m.h); fit = null; flats.clear() }
  else if (m.op === 'ref') { refs.delete(m.key); refs.set(m.key, gray(new Uint8ClampedArray(m.px), CW, CH)); for (const k of refs.keys()) { if (refs.size <= 40) break; refs.delete(k) } }
  else if (m.op === 'align') {
    let best: { fit: Fit; ok: number } | null = null
    // Beaucoup de cartes à essayer : un calage rapide pour toutes, puis en grand les deux meilleures
    let places = m.places, first = 1
    if (places.length > 3 && photo) {
      const quick = places.filter(p => refs.has(p.key)).map(p => ({ p, ok: align(photo!, fitOf(p.at, p.k), refs.get(p.key)!, true, true).ok })).sort((a, b) => b.ok - a.ok)
      places = quick.slice(0, 2).map(x => x.p); first = quick[0]?.ok ?? 0
    }
    // Déjà rien à voir en petit : inutile de regarder en grand (la bonne carte dépasse largement cette note)
    if (first < 0.12) places = []
    if (photo) for (const p of places) { const r = refs.get(p.key); if (!r) continue; const a = align(photo, fitOf(p.at, p.k), r); if (!best || a.ok > best.ok) best = a; if (best.ok > 0.6) break }
    fit = best?.fit ?? null
    out = best?.ok ?? 0
  } else if (m.op === 'same') out = fit && refs.has(m.key) ? sameness(flat(m.key), refs.get(m.key)!) : 0
  else if (m.op === 'symbol') out = fit && refs.has(m.key) ? symbolSeen(flat(m.key), refs.get(m.key)!) : null
  else if (!fit || !m.keys.every(k => refs.has(k))) out = m.keys.map(() => 0)
  else {
    // Beaucoup d'images : un premier regard écarte celles qui n'ont rien à voir, au lieu de toutes les comparer deux à deux
    const like = m.keys.length > 4 ? m.keys.map(k => sameness(flat(k), refs.get(k)!)) : m.keys.map(() => 1), top = Math.max(...like), kept = m.keys.filter((_, i) => like[i] > top * 0.72)
    const lead = judgePrints(kept.map(flat), kept.map(k => refs.get(k)!))
    out = m.keys.map(k => { const i = kept.indexOf(k); return i < 0 ? -1 : lead[i] })
  }
  self.postMessage({ id: m.id, out })
}
