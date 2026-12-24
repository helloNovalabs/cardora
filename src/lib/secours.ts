import { cachedJson } from './cache'
import { tcgCardPrice } from './tcg'
import type { Card, Price } from './types'

/** Un prix pour les cartes que personne ne vend aujourd'hui (public/data/prix-secours.json, fait par scripts/prix-secours.py).
 *  l : sa fiche TCGplayer, prix du jour ; v : dernier prix de vente connu ; a : dernière annonce vue ;
 *  b : la version la moins chère de la même carte ; s : pour un Pokémon, la carte du même nom la moins chère ; m : le verso de deux cartes à assembler, au prix de la moins chère des deux. */
export type Secours = ['l', number, number, number] | ['v' | 'a', number, string] | ['b' | 's' | 'm', number, 'EUR' | 'USD']
const LEFT = { b: { source: 'Version la moins chère', est: 'min' }, s: { source: 'Carte du même nom', est: 'like' }, m: { source: 'Carte à assembler', est: 'part' } } as const
const table = () => cachedJson<Record<string, Secours>>('/data/prix-secours.json', 24).catch((): Record<string, Secours> => ({}))

export function readSecours(x: Exclude<Secours, ['l', number, number, number]>): Price {
  if (x[0] === 'v') return { value: x[1], currency: 'USD', source: 'Dernier prix connu', updated: x[2] as string, est: 'sale' }
  if (x[0] === 'a') return { value: x[1], currency: 'USD', source: 'Dernière annonce vue', updated: x[2] as string, est: 'ask' }
  return { value: x[1], currency: x[2] as 'EUR' | 'USD', ...LEFT[x[0]] }
}
const priceOf = async (x: Secours | undefined): Promise<Price | null> => (!x ? null : x[0] === 'l' ? tcgCardPrice(x[1], String(x[2]), String(x[3])).catch(() => null) : readSecours(x as Exclude<Secours, ['l', number, number, number]>))

export const secoursPrice = async (key: string) => priceOf((await table())[key])
/** Complète les prix d'une extension. Un prix du jour passe toujours avant. */
export async function fillSecours(cards: Card[], prices: Record<string, Price>) {
  const left = cards.filter(c => prices[c.key]?.value == null || prices[c.key].est === 'ask')
  if (!left.length) return
  const t = await table()
  await Promise.all(left.map(async c => { const p = await priceOf(t[c.key]); if (p?.value != null && (prices[c.key]?.value == null || p.est === 'sale' && p.value <= prices[c.key].value!)) prices[c.key] = p }))
}
