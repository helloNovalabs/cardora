/** L'œil travaille à part, pour que la caméra reste fluide. */
import { DIM, find, findGlare, type Album, type Lens, type Place } from './eye'
import { fastEye } from './eyeFast'

let lens: Lens | null = null
const albums: Album[] = []
type Ask = { load: { K: number; url: string; games: { game: string; url: string }[] } } | { id: number; px: ArrayBuffer; W: number; H: number; at: Place[]; known?: boolean; haze?: boolean }
const bytes = async (url: string) => { const r = await fetch(url); if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer() }

self.onmessage = async (e: MessageEvent<Ask>) => {
  const m = e.data
  if ('load' in m) {
    try {
      if (!lens) { const f = new Float32Array(await bytes(m.load.url)); lens = { K: m.load.K, mean: f.subarray(0, DIM), W: f.subarray(DIM) }; lens.fast = fastEye(lens) }
      // Un jeu après l'autre, le plus probable d'abord : on peut déjà scanner pendant que les autres arrivent
      for (const g of m.load.games) {
        try { const X = new Int8Array(await bytes(g.url)); try { lens.fast?.add(X) } catch { lens.fast = null /* plus de place : le calcul d'avant, pour tous */ } albums.push({ game: g.game, X, n: X.length / m.load.K }); self.postMessage({ ready: g.game }) } catch { /* ce jeu attendra la prochaine fois */ }
      }
    } catch { self.postMessage({ failed: true }) }
    return
  }
  const px = new Uint8ClampedArray(m.px)
  let hits: { game: string; i: number; score: number; at: Place; twin?: boolean }[] = []
  if (lens && albums.length) for (const at of m.at) {
    const got = (m.haze ? findGlare(px, m.W, m.H, at, lens, albums) : find(px, m.W, m.H, at, lens, albums, 60, m.known)).map(h => ({ game: albums[h.album].game, i: h.i, score: h.score, at: h.place, ...(h.twin ? { twin: true } : {}) }))
    if (!hits.length || (got[0]?.score ?? 0) > hits[0].score) hits = got
    if ((hits[0]?.score ?? 0) > 0.85) break
  }
  self.postMessage({ id: m.id, hits })
}
