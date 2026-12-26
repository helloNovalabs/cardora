import type { Lens } from './eye'

/** Les deux calculs les plus longs de l'œil, faits par paquets par le processeur (WebAssembly) : quatre à huit fois plus vite.
 *  Le texte du programme est dans scripts/empreintes/oeil.wat. Téléphone trop ancien : null, et l'œil calcule comme avant. */
const CODE = 'AGFzbQEAAAABCQFgBX9/f39/AAMDAgAABQUBAQGAEAcUAwFtAgAEc29ydAAABXByaW50AAEK9wICtgEBB3sgA/0ABAAhBSAD/QAEECEGIAP9AAQgIQcgA/0ABDAhCAJAA0AgAUUNASAA/QAEACEKIAD9AAQQIQsgCv2HASAF/boBIAr9iAEgBv26Af2uASAL/YcBIAf9ugEgC/2IASAI/boB/a4B/a4BIQkgCSAJIAn9DQgJCgsMDQ4PAAECAwQFBgf9rgEhCSAEIAn9GwAgCf0bAWo2AgAgACACaiEAIARBBGohBCABQQFrIQEMAAsLC7wBAgJ/AnsCQANAIAFFDQEgAiEFIAMhBv0MAAAAAAAAAAAAAAAAAAAAACEH/QwAAAAAAAAAAAAAAAAAAAAAIQgDQCAHIAD9AAQAIAb9AAQA/eYB/eQBIQcgCCAA/QAEECAG/QAEEP3mAf3kASEIIABBIGohACAGQSBqIQYgBUEIayIFDQALIAcgCP3kASEHIAQgB/0fACAH/R8BkiAH/R8CIAf9HwOSkjgCACAEQQRqIQQgAUEBayEBDAALCws='
export interface Fast {
  /** Copie les empreintes d'un jeu ; rend son numéro */
  add: (X: Int8Array) => number
  /** L'empreinte d'une grille, avant mise à l'échelle */
  print: (c: Float32Array, out: Float32Array) => void
  /** Pour chaque carte du jeu, à quel point ses 32 premiers nombres ressemblent à q. À lire tout de suite. */
  sort: (album: number, q: Float32Array) => Int32Array
  /** La même chose sur les 96 nombres, q de n'importe quelle longueur */
  all: (album: number, q: Float32Array) => Float32Array
}
export function fastEye(l: Lens): Fast | null {
  try {
    const D = l.mean.length
    if (D % 8 || l.K < 32) return null
    const it = new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from(atob(CODE), c => c.charCodeAt(0)))).exports as unknown as { m: WebAssembly.Memory; sort: (x: number, n: number, K: number, q: number, o: number) => void; print: (w: number, K: number, D: number, c: number, o: number) => void }
    let end = 0
    /** Réserve de la place, à la suite */
    const room = (bytes: number) => { const at = end; end = (end + bytes + 15) & ~15; const more = Math.ceil((end - it.m.buffer.byteLength) / 65536); if (more > 0) it.m.grow(more); return at }
    const w = room(l.W.byteLength), c = room(D * 4), o = room(l.K * 4), q = room(64), games: { at: number; n: number; out: number }[] = []
    new Float32Array(it.m.buffer, w, l.W.length).set(l.W)
    return {
      add: X => { const n = X.length / l.K, at = room(X.length), out = room(n * 4); new Int8Array(it.m.buffer, at, X.length).set(X); return games.push({ at, n, out }) - 1 },
      print: (grid, out) => {
        const v = new Float32Array(it.m.buffer, c, D)
        for (let j = 0; j < D; j++) v[j] = grid[j] * 32 - l.mean[j]
        it.print(w, l.K, D, c, o)
        out.set(new Float32Array(it.m.buffer, o, l.K))
      },
      sort: (album, p) => {
        const g = games[album], v = new Int16Array(it.m.buffer, q, 32)
        for (let k = 0; k < 32; k++) v[k] = Math.round(p[k] * 8191)
        it.sort(g.at, g.n, l.K, q, g.out)
        return new Int32Array(it.m.buffer, g.out, g.n)
      },
      all: (album, p) => {
        const g = games[album], sum = new Float32Array(g.n), k0 = 8191 / Math.max(1e-9, ...p.map(Math.abs))
        // Le programme compte 32 nombres à la fois : on le lance sur chaque tiers de l'empreinte
        for (let from = 0; from < l.K; from += 32) {
          const v = new Int16Array(it.m.buffer, q, 32)
          for (let k = 0; k < 32; k++) v[k] = Math.round((p[from + k] ?? 0) * k0)
          it.sort(g.at + from, g.n, l.K, q, g.out)
          const part = new Int32Array(it.m.buffer, g.out, g.n)
          for (let i = 0; i < g.n; i++) sum[i] += part[i]
        }
        return sum
      },
    }
  } catch { return null }
}
