import { describe, expect, it } from 'vitest'
import { bw11Fr, enScan, frOnly, inFrCatalogue, serieFace } from './frOnly'
import type { SetData } from './games'
import type { Card, SetInfo } from './types'

const set = (id: string, name: string, x: Partial<SetInfo> = {}): SetInfo => ({ id, name, total: 1, logo: id + '.webp', ...x })
const card = (id: string, image = ''): Card => ({ key: 'pokemon:' + id, game: 'pokemon', id, setId: 's', number: id, name: id, image })

describe('catalogue français', () => {
  it('ne garde que les extensions françaises', () => {
    expect(inFrCatalogue({ id: 'sv08' })).toBe(true)
    expect(inFrCatalogue({ id: 'gym1', lang: 'en' })).toBe(false)
    expect(inFrCatalogue({ id: 'tcg-1528', lang: 'en' })).toBe(true)
    expect(inFrCatalogue({ id: '2019sm-fr' })).toBe(true)
  })
  it('retire les cartes anglaises, sauf celles qu’on possède', () => {
    const d = { set: set('sm1', 'Soleil et Lune'), cards: [card('a')], prices: {}, otherLang: { lang: 'en', cards: [card('x'), card('y')] } } as SetData
    expect(frOnly(d, () => false).otherLang).toBeUndefined()
    expect(frOnly(d, c => c.id === 'x').otherLang?.cards.map(c => c.id)).toEqual(['x'])
    const j = { set: set('tcg-1528', 'Cartes Jumbo'), cards: [card('1', 'https://assets.tcgdex.net/fr/a'), card('2', 'https://assets.tcgdex.net/en/a'), card('3', 'https://tcgplayer-cdn/3')], prices: {} } as SetData
    expect(frOnly(j, c => c.id === '3').cards.map(c => c.id)).toEqual(['1', '3'])
  })
  it('chaque série porte son logo, pas celui de la dernière extension', () => {
    expect(serieFace('XY', [set('xy12', 'Évolutions'), set('xy1', 'XY'), set('xyp', 'Promo XY')])?.id).toBe('xy1')
    expect(serieFace('EX', [set('ex16', 'EX Gardiens du Pouvoir'), set('ex1', 'EX Rubis & Saphir')])?.id).toBe('ex1')
  })
  it('POP : la marque sans numéro ; géantes : le logo du jeu', () => {
    expect(serieFace('POP', [set('pop9', 'POP Série 9', { logo: undefined, badge: { img: 'p', text: '9' } })])?.badge?.text).toBe('')
    expect(serieFace('Cartes géantes (XXL)', [set('tcg-1528', 'Cartes Jumbo', { logo: undefined })])?.badge?.img).toBe('/logos/pokemon.webp')
  })
  it('reconnaît les photos anglaises', () => {
    expect(enScan('pop1-3')).toBe(false) // sa vraie photo française est chez nous
    expect(enScan('pop1-13')).toBe(false)
    expect(bw11Fr('https://assets.tcgdex.net/en/bw/bw11/4', '4')).toBe('https://assets.tcgdex.net/fr/bw/bw11/4')
    expect(bw11Fr('https://assets.tcgdex.net/en/bw/bw11/RC3', 'RC3')).toBeUndefined()
  })
})
