import type { Card, Price } from './types'
import type { State } from './store'

type Print = { set_name: string; set_rarity?: string; set_price?: string }
type Prices = { cardmarket_price: string }

const num = (v: unknown) => { const n = typeof v === 'string' ? parseFloat(v) : NaN; return Number.isFinite(n) && n > 0 ? n : null }

/** Prix d'une carte Yu-Gi-Oh! dans une édition précise : celui de l'édition (TCGplayer), sinon le plus bas toutes éditions (Cardmarket). */
export function ygoPrintPrice(c: { card_sets?: Print[]; card_prices: Prices[] }, setName?: string, rarity?: string): Price {
  const s = (rarity ? c.card_sets?.find(x => x.set_name === setName && x.set_rarity === rarity) : undefined)
    ?? c.card_sets?.find(x => x.set_name === setName) ?? (setName ? undefined : c.card_sets?.[0])
  const v = num(s?.set_price)
  if (v != null) return { value: v, currency: 'USD', source: 'TCGplayer, cette édition (via YGOPRODeck)' }
  return { value: num(c.card_prices[0]?.cardmarket_price), currency: 'EUR', source: 'Cardmarket, prix le plus bas toutes éditions (via YGOPRODeck)' }
}

export type TpRow = { num: string; r?: string; price: Price }
const en = (n: string) => n.toUpperCase().replace(/-[A-Z]{2}(?=\d)/, '-EN')

/** Prix TCGplayer d'une carte d'après son numéro (GFTP-EN128) et sa rareté ; un numéro français est lu comme l'anglais. */
export function tpFor(rows: TpRow[], number: string, rarity?: string): Price | null {
  const same = rows.filter(x => en(x.num) === en(number))
  if (same.length === 0) return null
  const hit = same.find(x => x.r?.toLowerCase() === rarity?.toLowerCase())
  if (hit) return hit.price
  // Plusieurs raretés pour ce numéro et aucune n'est la bonne : pas de prix au hasard
  return same.length === 1 ? same[0].price : null
}

/** Les cartes TCGplayer d'une extension dont le numéro manque chez YGOPRODeck (extensions récentes encore incomplètes là-bas). */
export function ygoMissing<C extends { number: string }>(have: string[], tcg: C[]): C[] {
  const known = new Set(have.map(en))
  return tcg.filter(c => c.number && !known.has(en(c.number)))
}

// ---------- Une carte Yu-Gi-Oh! = une impression (extension + rareté) ----------
// Avant le 13/12/2026, la clé était « yugioh:<code de la carte> » : la même carte dans deux extensions
// (ou deux raretés) était confondue. Maintenant : id « <code>~<rareté> », clé « yugioh:<id>@<extension> ».

/** L'identifiant d'une impression : le code de la carte et sa rareté. */
export const ygoId = (passcode: string | number, rarity?: string) => `${passcode}~${rarity ?? ''}`
/** La clé d'une impression dans la collection. */
export const ygoKey = (id: string, setName: string) => `yugioh:${id}@${setName}`
/** Le code de la carte (pour YGOPRODeck), qu'on ait un ancien ou un nouvel identifiant. */
export const passcodeOf = (id: string) => id.split('~')[0]
/** Clé d'avant (une seule fiche pour toutes les éditions) ? */
export const isOldYgoKey = (key: string) => /^yugioh:\d+$/.test(key)

type WithCard = { card: Card }
/** Une ancienne fiche Yu-Gi-Oh! devient celle de son impression (l'extension et la rareté notées dessus). */
function upgrade<T extends WithCard>(x: T): T {
  const c = x.card
  if (c?.game !== 'yugioh' || !isOldYgoKey(c.key)) return x
  const id = ygoId(c.id, c.rarity)
  return { ...x, card: { ...c, id, key: ygoKey(id, c.setId) } }
}

/** Passe une collection aux nouvelles clés Yu-Gi-Oh! sans rien perdre (sans effet si c'est déjà fait). */
export function migrateYgo(s: State): State {
  const old = (r?: Record<string, unknown>) => !!r && Object.keys(r).some(isOldYgoKey)
  if (!old(s.owned) && !old(s.wish) && !(s.sales ?? []).some(x => x.card?.game === 'yugioh' && isOldYgoKey(x.card.key))) return s
  const owned: State['owned'] = {}
  for (const [k, v] of Object.entries(s.owned)) {
    const n = isOldYgoKey(k) ? upgrade(v) : v
    const nk = n.card?.key ?? k
    // Déjà là sous la nouvelle clé (fiche venue d'un autre appareil) : on garde la plus fournie
    owned[nk] = owned[nk] && owned[nk].qty >= n.qty ? owned[nk] : n
  }
  let wish = s.wish
  if (wish) {
    const w: NonNullable<State['wish']> = {}
    for (const [k, v] of Object.entries(wish)) { const n = isOldYgoKey(k) ? upgrade(v) : v; w[n.card?.key ?? k] = n }
    wish = w
  }
  return { ...s, owned, ...(wish ? { wish } : {}), ...(s.sales ? { sales: s.sales.map(upgrade) } : {}) }
}
