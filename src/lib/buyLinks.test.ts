import { describe, expect, it } from 'vitest'
import { buyLinks, cardLinks } from '../components/Lang'

const url = (l: { name: string; url: string }[], n: string) => l.find(x => x.name === n)?.url ?? ''

describe('liens vendeurs vers la carte exacte', () => {
  it('TCGplayer : la fiche du produit quand on a son numéro', () => {
    expect(url(buyLinks('pokemon', 'Dracaufeu', 'fr', '199', 12345), 'TCGplayer')).toBe('https://www.tcgplayer.com/product/12345')
    expect(url(buyLinks('pokemon', 'Dracaufeu', 'fr', '199', '678'), 'TCGplayer')).toMatch(/\/product\/678$/)
  })
  it('carte géante : on cherche la géante, pas la carte normale', () => {
    const l = cardLinks({ key: 'pokemon:91614', game: 'pokemon', id: '91614', setId: 'tcg-1528', number: 'XY17', name: 'Dracaufeu-EX', en: 'Charizard EX - XY17 (XY Black Star Promos)', image: '' }, 'fr')
    expect(url(l, 'eBay')).toContain(encodeURIComponent('Dracaufeu-EX jumbo XY17 FR'))
    expect(url(l, 'Cardmarket')).toContain(encodeURIComponent('Charizard EX XY17'))
    expect(url(l, 'TCGplayer')).toMatch(/\/product\/91614$/)
  })
  it('TCGplayer : la recherche sans numéro de produit', () => {
    expect(url(buyLinks('pokemon', 'Dracaufeu'), 'TCGplayer')).toBe('https://www.tcgplayer.com/search/all/product?q=Dracaufeu')
  })
  it('Cardmarket : nom + numéro + langue', () => {
    const u = url(buyLinks('pokemon', 'Dracaufeu', 'fr', '199'), 'Cardmarket')
    expect(u).toContain('searchString=Dracaufeu%20199')
    expect(u).toContain('language=2')
  })
  it('numéro « 122/086 » : seulement 122', () => {
    expect(url(buyLinks('pokemon', 'Amphinobi', undefined, '122/086'), 'Cardmarket')).toMatch(/searchString=Amphinobi%20122$/)
  })
  it('Cardmarket sans numéro : le nom seul', () => {
    expect(url(buyLinks('pokemon', 'Dracaufeu'), 'Cardmarket')).toMatch(/searchString=Dracaufeu$/)
  })
  it('eBay : nom, numéro et langue', () => {
    expect(url(buyLinks('pokemon', 'Dracaufeu', 'fr', '199'), 'eBay')).toContain('_nkw=Dracaufeu%20199%20FR')
  })
  it('Voggt et Whatnot : la recherche du nom', () => {
    expect(url(buyLinks('pokemon', 'Dracaufeu ex', 'fr', '199'), 'Voggt')).toMatch(/voggt\.com\/(fr\/)?search\?key=Dracaufeu%20ex$/)
    expect(url(buyLinks('pokemon', 'Dracaufeu ex', 'fr', '199'), 'Whatnot')).toMatch(/whatnot\.com\/(fr-FR\/)?search\?query=Dracaufeu%20ex$/)
  })
})
