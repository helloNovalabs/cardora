import type { Sale, Sealed, Snap, State } from './store'
import { markScanned } from './copies.ts'
import { migrateYgo } from './ygo'

/** Réunit deux collections sans rien perdre : pour chaque carte on garde la plus grande quantité
 *  (et le prix d'achat noté d'un côté ou de l'autre), tous les classeurs suivis (ceux de `a` d'abord),
 *  tous les objets scellés et l'historique de valeur jour par jour. */
export function mergeStates(a: State, b: State): State {
  // Les deux côtés avec les clés Yu-Gi-Oh! d'aujourd'hui (le compte peut encore avoir les anciennes)
  a = migrateYgo(a); b = migrateYgo(b)
  const owned: State['owned'] = { ...b.owned }
  for (const k in a.owned) {
    const x = a.owned[k], y = owned[k]
    if (!y) { owned[k] = x; continue }
    // À égalité, on garde la fiche qui a le détail des versions (sinon un vieil appareil l'effacerait)
    const keep = x.qty > y.qty ? x : y.qty > x.qty ? y : y.copies && !x.copies ? y : x
    owned[k] = { ...keep, addedAt: Math.min(x.addedAt, y.addedAt), buy: keep.buy ?? (keep === x ? y.buy : x.buy) ?? null, grade: keep.grade ?? (keep === x ? y.grade : x.grade) ?? null, boughtAt: keep.boughtAt ?? (keep === x ? y.boughtAt : x.boughtAt) ?? null, scanned: Math.min(keep.qty, Math.max(x.scanned ?? 0, y.scanned ?? 0)) }
    // Mon prix noté : le plus récent des deux
    const note = [x.mine, y.mine].filter(n => !!n).sort((p, q) => q.at - p.at)[0]
    if (note) owned[k] = { ...owned[k], mine: note }
    // Fiche avec détail : le détail suit le nombre de scannés gardé
    const m = owned[k]
    if (m.copies) owned[k] = { ...m, copies: markScanned(m.copies, m.scanned ?? 0) }
  }
  const followed = [...a.followed]
  for (const f of b.followed) if (!followed.some(x => x.game === f.game && x.setId === f.setId)) followed.push(f)

  const sealed: Sealed[] = [...(a.sealed ?? [])]
  for (const s of b.sealed ?? []) if (!sealed.some(x => x.id === s.id)) sealed.push(s)

  const days = new Map<string, Snap>()
  for (const h of [...(b.history ?? []), ...(a.history ?? [])]) days.set(h.d, h)
  const history = [...days.values()].sort((x, y) => x.d.localeCompare(y.d))

  // Les scans des deux côtés ; un scan déjà rangé d'un côté l'est partout
  const scans = new Map([...(b.scans ?? []), ...(a.scans ?? [])].map(x => [x.id, x]))
  for (const x of b.scans ?? []) if (x.done && !scans.get(x.id)!.done) scans.set(x.id, x)
  const log = [...scans.values()].sort((x, y) => y.at - x.at).slice(0, 60)

  const wish = { ...b.wish, ...a.wish }
  const alerts = a.alerts ?? b.alerts
  const budget = a.budget ?? b.budget ?? null
  const sales: Sale[] = [...(a.sales ?? [])]
  for (const x of b.sales ?? []) if (!sales.some(y => y.id === x.id)) sales.push(x)
  sales.sort((x, y) => y.at - x.at)
  return { owned, followed, sealed, history, ...(Object.keys(wish).length ? { wish } : {}), ...(alerts ? { alerts } : {}), ...(sales.length ? { sales } : {}), ...(budget != null ? { budget } : {}), ...(log.length ? { scans: log } : {}) }
}
