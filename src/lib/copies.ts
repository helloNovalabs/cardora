import type { Owned } from './store'

/** État d'une carte (facultatif) : Near Mint, Excellent, Good, Light Played, Played, Poor. */
export type Cond = 'NM' | 'EX' | 'GD' | 'LP' | 'PL' | 'PO'
/** Un exemplaire : sa version (normal, reverse, reverse-pokeball…), sa langue, son état, combien, dont combien scannés. */
export interface Copy { v: string; lang: string; qty: number; scanned?: number; cond?: Cond }
type Which = { v: string; lang: string; cond?: Cond }

const same = (a: Which, b: Which) => a.v === b.v && a.lang === b.lang && (a.cond ?? null) === (b.cond ?? null)

/** Le détail d'une fiche ; une fiche d'avant (sans détail) devient des Normales dans sa langue. */
export function copiesOf(o: { qty: number; lang?: string; scanned?: number; copies?: Copy[] }, fallbackLang: string): Copy[] {
  if (o.copies) {
    // Détail qui ne colle plus à la quantité (vieil onglet, fusion) : on le répare avec des Normales
    let list = o.copies.map(c => (c.scanned && c.scanned > c.qty ? { ...c, scanned: c.qty } : c))
    let sum = list.reduce((n, c) => n + c.qty, 0)
    for (; sum < o.qty; sum++) list = addCopy(list, { v: 'normal', lang: o.lang ?? fallbackLang })
    for (; sum > Math.max(0, o.qty); sum--) list = removeCopy(list)
    return list
  }
  if (o.qty <= 0) return []
  return [{ v: 'normal', lang: o.lang ?? fallbackLang, qty: o.qty, ...(o.scanned ? { scanned: Math.min(o.scanned, o.qty) } : {}) }]
}

/** Remet la fiche d'accord avec son détail : quantité, scannés, langue la plus présente. */
export function withCopies(o: Owned, copies: Copy[]): Owned {
  const list = copies.filter(c => c.qty > 0).map(c => (c.scanned ? { ...c, scanned: Math.min(c.scanned, c.qty) } : c))
  const qty = list.reduce((n, c) => n + c.qty, 0)
  const scanned = list.reduce((n, c) => n + (c.scanned ?? 0), 0)
  const byLang = new Map<string, number>()
  for (const c of list) byLang.set(c.lang, (byLang.get(c.lang) ?? 0) + c.qty)
  let lang = o.lang
  let best = -1
  for (const [l, n] of byLang) if (n > best) { best = n; lang = l }
  return { ...o, copies: list, qty, scanned, lang }
}

/** Ajoute un exemplaire (même version, langue et état : on augmente la quantité). */
export function addCopy(list: Copy[], c: Which & { scanned?: boolean }): Copy[] {
  const i = list.findIndex(x => same(x, c))
  const plus = c.scanned ? 1 : 0
  if (i >= 0) return list.map((x, j) => (j === i ? { ...x, qty: x.qty + 1, ...(plus || x.scanned ? { scanned: (x.scanned ?? 0) + plus } : {}) } : x))
  return [...list, { v: c.v, lang: c.lang, qty: 1, ...(c.cond ? { cond: c.cond } : {}), ...(plus ? { scanned: 1 } : {}) }]
}

/** L'exemplaire à retirer quand l'écran ne précise pas : une Normale non scannée d'abord, puis la version la plus nombreuse ;
 *  un exemplaire scanné seulement s'il ne reste que des scannés. */
function pickIndex(list: Copy[]): number {
  const order = list.map((c, i) => ({ c, i })).sort((a, b) =>
    Number(b.c.v === 'normal') - Number(a.c.v === 'normal') || b.c.qty - a.c.qty)
  const free = order.find(x => x.c.qty > (x.c.scanned ?? 0))
  return (free ?? order[0])?.i ?? -1
}

function dec(c: Copy): Copy {
  const qty = c.qty - 1
  const scanned = Math.min(c.scanned ?? 0, qty)
  const { scanned: _, ...rest } = c
  return scanned ? { ...rest, qty, scanned } : { ...rest, qty }
}

/** Retire un exemplaire (précis, ou choisi selon la règle ci-dessus). */
export function removeCopy(list: Copy[], which?: Which): Copy[] {
  const i = which ? list.findIndex(x => same(x, which)) : pickIndex(list)
  if (i < 0) return list
  return list.map((x, j) => (j === i ? dec(x) : x)).filter(x => x.qty > 0)
}

/** Sort n exemplaires (pour une vente), dans le même ordre que removeCopy. */
export function takeCopies(list: Copy[], n: number): { left: Copy[]; taken: Copy[] } {
  let left = list
  let taken: Copy[] = []
  for (let k = 0; k < n; k++) {
    const i = pickIndex(left)
    if (i < 0) break
    const c = left[i]
    taken = addCopy(taken, { v: c.v, lang: c.lang, cond: c.cond, scanned: (c.scanned ?? 0) >= c.qty })
    left = left.map((x, j) => (j === i ? dec(x) : x)).filter(x => x.qty > 0)
  }
  return { left, taken }
}

/** Porte le nombre d'exemplaires scannés à `n` (sans dépasser les quantités), en marquant les Normales d'abord. */
export function markScanned(list: Copy[], n: number): Copy[] {
  let need = n - list.reduce((k, c) => k + (c.scanned ?? 0), 0)
  if (need <= 0) return list
  const order = list.map((_, i) => i).sort((a, b) => Number(list[b].v === 'normal') - Number(list[a].v === 'normal'))
  const out = [...list]
  for (const i of order) {
    if (need <= 0) break
    const room = out[i].qty - (out[i].scanned ?? 0)
    const add = Math.min(room, need)
    if (add > 0) { out[i] = { ...out[i], scanned: (out[i].scanned ?? 0) + add }; need -= add }
  }
  return out
}

/** L'exemplaire que removeCopy retirerait sans précision (pour « Annuler » : on le remet tel quel). */
export function nextToRemove(list: Copy[]): (Which & { scanned: boolean }) | null {
  const i = pickIndex(list)
  if (i < 0) return null
  const c = list[i]
  return { v: c.v, lang: c.lang, ...(c.cond ? { cond: c.cond } : {}), scanned: (c.scanned ?? 0) >= c.qty }
}
