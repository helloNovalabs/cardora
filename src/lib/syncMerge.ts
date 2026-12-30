import type { Owned, Sealed, State, Wish } from './store'
import { mergeStates } from './merge'
import { migrateYgo } from './ygo'

/**
 * Ce que cet appareil et le compte avaient en commun au dernier enregistrement réussi : une petite empreinte par carte, pas la collection entière.
 * C'est ce qui permet de savoir QUI a changé quoi : une carte absente ici mais présente dans `Base` a été supprimée,
 * absente des deux elle vient d'être ajoutée ailleurs. Sans `Base` (premier lien, appareil vidé), on réunit tout sans rien enlever.
 */
export interface Base { owned: Marks; wish: Marks; sealed: Marks; sales: Marks; scans: Marks; followed: Marks; budget: number | null; email: boolean | null }
type Marks = Record<string, string>

/** Un texte toujours pareil pour le même contenu : la base range les champs dans un autre ordre. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join()}]`
  if (v && typeof v === 'object') return `{${Object.entries(v).filter(([, x]) => x != null).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, x]) => `${k}:${stable(x)}`).join()}}`
  return JSON.stringify(v) ?? ''
}
function mark(v: unknown): string {
  const s = stable(v)
  let a = 0x811c9dc5, b = 0x9e3779b9
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x85ebca6b) }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36)
}
// Seulement ce que la personne décide. Les prix, les noms traduits et les images changent tout seuls : ce ne sont pas des modifications.
const ownedMark = ({ card: _c, price: _p, grade, ...o }: Owned) => mark({ ...o, grade: grade?.auto ? { ...grade, value: null } : grade })
const wishMark = (w: Wish) => mark({ target: w.target })
const sealedMark = ({ image: _i, logo: _l, name, setName: _s, value, valueAt: _v, avg7: _a, avg30: _b, ...x }: Sealed) => mark(x.src ? x : { ...x, name, value })
const setKey = (f: { game: string; setId: string }) => `${f.game}|${f.setId}`

const each = <T>(o: Record<string, T> | undefined, f: (x: T) => string): Marks => Object.fromEntries(Object.entries(o ?? {}).map(([k, x]) => [k, f(x)]))
const byId = <T>(l: T[] | undefined, id: (x: T) => string) => Object.fromEntries((l ?? []).map(x => [id(x), x])) as Record<string, T>
const id = (x: { id: string }) => x.id

export const baseOf = (s: State): Base => ({
  owned: each(s.owned, ownedMark), wish: each(s.wish, wishMark), sealed: each(byId(s.sealed, id), sealedMark),
  sales: each(byId(s.sales, id), ({ card: _c, ...x }) => mark(x)), scans: each(byId(s.scans, id), x => mark(x.done)), followed: each(byId(s.followed, setKey), () => '1'),
  budget: s.budget ?? null, email: s.alerts?.email ?? null,
})

/** Ce que chaque côté doit montrer à la réunion, une fois écartés les suppressions et les changements faits d'un seul côté. */
function settle<T>(a: Record<string, T>, b: Record<string, T>, base: Marks, f: (x: T) => string, take: (from: T, other: T) => T = x => x): [Record<string, T>, Record<string, T>] {
  const x = { ...a }, y = { ...b }
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const was = Object.hasOwn(base, k) ? base[k] : undefined
    if (was === undefined) continue // ajoutée d'un côté ou des deux : on garde
    if (!(k in a)) { if (f(b[k]) === was) delete y[k] } // supprimée ici, pas touchée ailleurs
    else if (!(k in b)) { if (f(a[k]) === was) delete x[k] } // supprimée ailleurs, pas touchée ici
    else {
      const here = f(a[k]) !== was, there = f(b[k]) !== was
      if (there && !here) x[k] = y[k] = take(b[k], a[k])
      else if (here && !there) y[k] = a[k]
    }
  }
  return [x, y]
}
const bare = (s: State) => !Object.keys(s.owned).length && !s.sealed?.length && !Object.keys(s.wish ?? {}).length

/** Réunit cet appareil et le compte, en respectant ce qui a été supprimé ou changé depuis la dernière fois. */
export function mergeSince(local: State, cloud: State, base: Base | null): State {
  // Un côté vide alors qu'il ne l'était pas : plutôt un stockage effacé qu'une collection supprimée carte par carte. On ne retire rien.
  if (!base || bare(local) || bare(cloud)) return mergeStates(local, cloud)
  const a = migrateYgo(local), b = migrateYgo(cloud)
  const keepPrice = <T extends { price: unknown }>(from: T, other: T): T => ({ ...from, price: other.price ?? from.price })
  const [ao, bo] = settle(a.owned, b.owned, base.owned, ownedMark, keepPrice)
  const [aw, bw] = settle(a.wish ?? {}, b.wish ?? {}, base.wish, wishMark, keepPrice)
  const list = <T>(l: T[] | undefined, r: T[] | undefined, key: (x: T) => string, was: Marks, f: (x: T) => string) => settle(byId(l, key), byId(r, key), was, f).map(o => Object.values(o)) as [T[], T[]]
  const [as, bs] = list(a.sealed, b.sealed, id, base.sealed, sealedMark)
  const [al, bl] = list(a.sales, b.sales, id, base.sales, ({ card: _c, ...x }) => mark(x))
  const [ac, bc] = list(a.scans, b.scans, id, base.scans, x => mark(x.done))
  const [af, bf] = list(a.followed, b.followed, setKey, base.followed, () => '1')
  const budget = (a.budget ?? null) === base.budget ? b.budget ?? null : a.budget ?? null
  const alerts = (a.alerts?.email ?? null) === base.email ? b.alerts ?? a.alerts : a.alerts
  return mergeStates(
    { ...a, owned: ao, wish: aw, sealed: as, sales: al, scans: ac, followed: af, budget, alerts },
    { ...b, owned: bo, wish: bw, sealed: bs, sales: bl, scans: bc, followed: bf, budget, alerts })
}
/** Même contenu, prix compris ? (rien à renvoyer) */
export const sameState = (a: State, b: State) => stable(a) === stable(b)
