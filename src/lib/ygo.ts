import type { Price } from './types'

type Print = { set_name: string; set_price?: string }
type Prices = { cardmarket_price: string }

const num = (v: unknown) => { const n = typeof v === 'string' ? parseFloat(v) : NaN; return Number.isFinite(n) && n > 0 ? n : null }

/** Prix d'une carte Yu-Gi-Oh! dans une édition précise : celui de l'édition (TCGplayer), sinon le plus bas toutes éditions (Cardmarket). */
export function ygoPrintPrice(c: { card_sets?: Print[]; card_prices: Prices[] }, setName?: string): Price {
  const s = c.card_sets?.find(x => x.set_name === setName) ?? (setName ? undefined : c.card_sets?.[0])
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
  return hit?.price ?? [...same].sort((a, b) => (a.price.value ?? 0) - (b.price.value ?? 0))[0].price
}
