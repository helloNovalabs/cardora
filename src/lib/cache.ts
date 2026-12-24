import { politeFetch } from './polite'

const mem = new Map<string, unknown>()
const PREFIX = 'cardora-cache:'

/** Récupère du JSON avec un cache mémoire + appareil (durée en heures). */
export async function cachedJson<T>(url: string, hours = 24): Promise<T> {
  return cachedMap<T, T>(url, hours, d => d)
}

/** Pareil, mais on ne garde que ce qui sert (`map`) : utile pour les gros fichiers. `keep` à faux : pas de copie sur l'appareil (elle prendrait la place de la collection). */
export function cachedMap<R, T>(url: string, hours: number, map: (raw: R) => T, keep = true): Promise<T> {
  // La même demande déjà partie : on attend sa réponse au lieu d'en envoyer une deuxième
  const now = going.get(url)
  if (now) return now as Promise<T>
  const p = fetchMap(url, hours, map, keep).finally(() => going.delete(url))
  going.set(url, p)
  return p
}
const going = new Map<string, Promise<unknown>>()

async function fetchMap<R, T>(url: string, hours: number, map: (raw: R) => T, keep: boolean): Promise<T> {
  if (mem.has(url)) return mem.get(url) as T
  try {
    const raw = localStorage.getItem(PREFIX + url)
    if (raw) {
      const { t, d } = JSON.parse(raw)
      if (Date.now() - t < hours * 3600_000) {
        mem.set(url, d)
        return d as T
      }
    }
  } catch { /* pas de stockage : on ignore */ }
  const res = await politeFetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const d = map((await res.json()) as R)
  mem.set(url, d)
  if (!keep) { try { localStorage.removeItem(PREFIX + url) } catch { /* pas de stockage */ } return d }
  putSafe(PREFIX + url, JSON.stringify({ t: Date.now(), d }))
  return d
}

/** Place laissée aux fiches gardées sur l'appareil, en caractères. L'iPhone s'arrête vers 2,5 millions pour tout le site : la collection doit y tenir aussi. */
const BUDGET = 1_500_000
/** Retire les fiches les plus anciennes jusqu'à ce que le reste tienne dans `max`. Ne touche jamais à la collection. */
export function pruneCache(max = BUDGET, box: Storage = localStorage) {
  const all: { k: string; t: number; n: number }[] = []
  for (let i = 0; i < box.length; i++) {
    const k = box.key(i)
    if (!k?.startsWith(PREFIX)) continue
    const v = box.getItem(k) ?? ''
    // La date est écrite au début : pas besoin de relire toute la fiche
    all.push({ k, t: Number(v.match(/^\{"t":(\d+)/)?.[1] ?? 0), n: k.length + v.length })
  }
  let left = all.reduce((a, x) => a + x.n, 0)
  for (const x of all.sort((a, b) => a.t - b.t)) {
    if (left <= max) break
    box.removeItem(x.k); left -= x.n
  }
}
/** Écrit sur l'appareil. Plus de place : on retire de vieilles fiches et on réessaie. `must` : la collection, qui passe avant toutes les fiches. */
export function putSafe(k: string, v: string, must = false, box?: Storage): boolean {
  try { box ??= localStorage } catch { return false }
  for (const max of [null, BUDGET / 2, ...(must ? [0] : [])]) {
    try { if (max != null) pruneCache(max, box); box.setItem(k, v); return true } catch { /* plein : on fait de la place */ }
  }
  return false
}
// Au calme, une fois par ouverture : les fiches ne débordent plus
if (typeof window !== 'undefined') window.setTimeout(() => { try { pruneCache() } catch { /* pas de stockage */ } }, 8000)

/** Lance des tâches avec au plus `n` en même temps. */
export async function pool<T>(items: T[], n: number, fn: (x: T) => Promise<void>) {
  let i = 0
  const workers = Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) {
      const x = items[i++]
      try { await fn(x) } catch { /* une carte en erreur ne bloque pas les autres */ }
    }
  })
  await Promise.all(workers)
}
