import { describe, expect, it } from 'vitest'
import { apartPrices } from './apart'

const v = (foil: string, idProduct: number, eu: number | null, us: number | null) => ({
  type: 'reverse', foil, pricing: { cardmarket: { idProduct, trend: eu ?? undefined }, tcgplayer: { unit: 'USD', holofoil: { marketPrice: us ?? undefined } } },
})
const run = (pb: [number | null, number | null], mb: [number | null, number | null]) => {
  const r = apartPrices({ variants_detailed: [{ type: 'normal' }, v('pokeball', 2, ...pb), v('masterball', 3, ...mb)] }, 1, .87)
  return [r['reverse-pokeball'], r['reverse-masterball']].map(p => p && [p.value, p.currency])
}

describe('apartPrices', () => {
  it('remet à leur place deux prix échangés (Couverdure, Basculin)', () => {
    expect(run([8, .37], [.46, 14.56])).toEqual([[.46, 'EUR'], [8, 'EUR']])
    expect(run([1.99, .31], [.2, 1.89])).toEqual([[.2, 'EUR'], [1.99, 'EUR']])
  })
  it('ne touche pas aux prix qui se tiennent', () => {
    expect(run([1, .25], [9, 12])).toEqual([[1, 'EUR'], [9, 'EUR']])
    expect(run([.03, .17], [1.5, .9])).toEqual([[.03, 'EUR'], [1.5, 'EUR']])
  })
  it('prend le prix américain quand l’écart ne s’explique pas par un échange', () => {
    expect(run([1, .33], [.45, 14])).toEqual([[1, 'EUR'], [14, 'USD']])
    expect(run([null, .3], [.25, 9.8])).toEqual([undefined, [9.8, 'USD']])
  })
  it('sans prix américain, garde Cardmarket ; ne reprend jamais le produit de la carte', () => {
    expect(run([8, null], [.46, null])).toEqual([[8, 'EUR'], [.46, 'EUR']])
    expect(apartPrices({ variants_detailed: [v('pokeball', 1, 5, 5)] }, 1, .87)).toEqual({})
  })
})
