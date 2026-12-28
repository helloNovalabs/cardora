import { cachedJson } from './cache'
import { tcgCardPrice } from './tcg'
import type { Card, Price } from './types'

/** Un prix pour les cartes que personne ne vend aujourd'hui (public/data/prix-secours.json, fait par scripts/prix-secours.py).
 *  l : sa fiche TCGplayer, prix du jour ; v : dernier prix de vente connu ; a : dernière annonce vue ;
 *  b : la version la moins chère de la même carte ; s : pour un Pokémon, la carte du même nom la moins chère ; m : le verso de deux cartes à assembler, au prix de la moins chère des deux ;
 *  e : pour une carte chinoise, la même carte (même dessin) vendue en Europe. c : son prix européen (Cardmarket) pour un petit jeu, relevé à la main ; 1 à la fin : une seule vente connue.
 *  Les repères d'autres éditions et les chinoises sont dans prix-reperes.json (docs/outils-essai/prix/reperes). */
export type Secours = ['l', number, number, number] | ['v' | 'a' | 'e', number, string] | ['b' | 's' | 'm', number, 'EUR' | 'USD'] | ['c', number, string, 1?]
const LEFT = { b: { source: 'Version la moins chère', est: 'min' }, s: { source: 'Carte du même nom', est: 'like' }, m: { source: 'Carte à assembler', est: 'part' } } as const
const file = (f: string) => cachedJson<Record<string, Secours>>(`/data/${f}.json`, 24).catch((): Record<string, Secours> => ({}))
const table = async () => { const [mine, more] = await Promise.all([file('prix-secours'), file('prix-reperes')]); return { ...more, ...mine } }

export function readSecours(x: Exclude<Secours, ['l', number, number, number]>): Price {
  if (x[0] === 'v') return { value: x[1], currency: 'USD', source: 'Dernier prix connu', updated: x[2] as string, est: 'sale' }
  if (x[0] === 'a') return { value: x[1], currency: 'USD', source: 'Dernière annonce vue', updated: x[2] as string, est: 'ask' }
  if (x[0] === 'e') return { value: x[1], currency: 'EUR', source: 'Même carte vendue en Europe', updated: x[2] as string, est: 'west' }
  if (x[0] === 'c') return { value: x[1], currency: 'EUR', source: 'Cardmarket', updated: x[2], ...(x[3] ? { thin: true } : {}) }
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
