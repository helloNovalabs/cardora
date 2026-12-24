/** La comparaison de près travaille à part, pour que la caméra reste fluide. */
import { align, CH, CW, fitOf, flatten, gray, judgePrints, sameness, type Fit, type Gray } from './closeUp'
import type { Place } from './eye'

let photo: Gray | null = null, fit: Fit | null = null
/** La photo redressée, calée sur chaque image */
const flats = new Map<string, Gray>()
const flat = (key: string) => { let f = flats.get(key); if (!f) { f = flatten(photo!, align(photo!, fit!, refs.get(key)!, false).fit, CW, CH); flats.set(key, f) } return f }
const refs = new Map<string, Gray>()
export type Job = { id: number } & ({ op: 'photo'; px: ArrayBuffer; w: number; h: number } | { op: 'ref'; key: string; px: ArrayBuffer } | { op: 'align'; places: { key: string; at: Place; k: number }[] } | { op: 'judge'; keys: string[] } | { op: 'same'; key: string })
self.onmessage = (e: MessageEvent<Job>) => {
  const m = e.data
  let out: unknown = null
  if (m.op === 'photo') { photo = gray(new Uint8ClampedArray(m.px), m.w, m.h); fit = null; flats.clear() }
  else if (m.op === 'ref') { refs.delete(m.key); refs.set(m.key, gray(new Uint8ClampedArray(m.px), CW, CH)); for (const k of refs.keys()) { if (refs.size <= 40) break; refs.delete(k) } }
  else if (m.op === 'align') {
    let best: { fit: Fit; ok: number } | null = null
    if (photo) for (const p of m.places) { const r = refs.get(p.key); if (!r) continue; const a = align(photo, fitOf(p.at, p.k), r); if (!best || a.ok > best.ok) best = a; if (best.ok > 0.6) break }
    fit = best?.fit ?? null
    out = best?.ok ?? 0
  } else if (m.op === 'same') out = fit && refs.has(m.key) ? sameness(flat(m.key), refs.get(m.key)!) : 0
  else out = fit && m.keys.every(k => refs.has(k)) ? judgePrints(m.keys.map(flat), m.keys.map(k => refs.get(k)!)) : m.keys.map(() => 0)
  self.postMessage({ id: m.id, out })
}
