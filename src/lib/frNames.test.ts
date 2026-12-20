import { beforeAll, describe, expect, it, vi } from 'vitest'
vi.mock('./i18n', async o => ({ ...(await o<typeof import('./i18n')>()), getAppLang: () => 'fr' }))
const { monsToEn, monsToFr, sealedToFr, setMons, setToFr } = await import('./frNames')
const { matches, searchWords, namer } = await import('./sealedSearch')
const { buyLinks } = await import('../components/Lang')

const sets = new Map([['pitch black', 'Nuit Noire'], ['winterspell', 'Givresort']])
beforeAll(() => setMons({ Charizard: 'Dracaufeu', Gengar: 'Ectoplasma', Mew: 'Mew', Exeggutor: 'Noadkoko' }))

describe('noms français', () => {
  const n = (x: string, set: string, g = 'pokemon') => sealedToFr(x, set, sets, g).name
  it('produits scellés', () => {
    expect(n('Pitch Black Booster Box', 'ME05: Pitch Black')).toBe('Display de boosters Nuit Noire')
    expect(n('Pitch Black Elite Trainer Box', 'ME05: Pitch Black')).toBe('Coffret Dresseur d’élite Nuit Noire')
    expect(n('Pitch Black Premium Checklane Blister [Gengar Line]', 'ME05: Pitch Black')).toBe('Blister premium Nuit Noire (Ectoplasma)')
    expect(n('Disney Lorcana: Winterspell Illumineer\'s Trove', 'Winterspell', 'lorcana')).toBe('Trésor des Illumineurs Givresort')
    expect(n('Structure Deck: HERO Force (All Foil Edition) Deck', 'Structure Deck: HERO Force (All Foil Edition)', 'yugioh')).toMatch(/^Deck de structure HERO Force/)
    expect(n('Starter Deck 38: Baroque Works Display', 'ST-38: Starter Deck 38 Baroque Works', 'onepiece')).toBe('Deck de démarrage 38 : Baroque Works (présentoir entier)')
  })
  it('extension sans nom français connu : le nom anglais, sans son code', () => { expect(setToFr('ME07: Flowing Fists', sets)).toBe('Flowing Fists') })
  it('Pokémon, dans les deux sens', () => {
    expect(monsToFr('Mega Charizard X ex')).toBe('Méga-Dracaufeu X-ex')
    expect(monsToEn('Méga-Dracaufeu X-ex')).toBe('Mega Charizard X ex')
    expect(monsToFr('Mewtwo')).toBe('Mewtwo')
  })
})
describe('recherche de produits', () => {
  it('trouve avec les mots français, anglais, au pluriel ou en abrégé', async () => {
    const nm = await namer('pokemon', false)
    const set = { id: '1', name: 'ME05: Pitch Black', total: 0 }
    const x = { id: 1, name: 'Pitch Black Elite Trainer Box', image: 'x', price: null, src: '' }
    const it = { ...nm.item(x, set), setName: 'Nuit Noire', ...sealedToFr(x.name, set.name, sets, 'pokemon') }
    for (const q of ['coffret nuit noire', 'coffrets Nuit Noire', 'ETB nuit noire', 'pitch black', 'pokémon nuit noire']) expect(matches(it, searchWords(q, 'Pokémon')), q).toBe(true)
    expect(matches(it, searchWords('display nuit noire', 'Pokémon'))).toBe(false)
  })
})
describe('vendeurs pour les Français', () => {
  const u = (n: string, l = buyLinks('pokemon', 'Dracaufeu-ex', 'fr', '199')) => l.find(x => x.name === n)?.url ?? ''
  it('TCGplayer reçoit le nom anglais, les sites français le nom français', () => {
    expect(u('TCGplayer')).toContain('Charizard%20ex')
    for (const n of ['Playin', 'UltraJeux', 'Vinted', 'Leboncoin', 'Voggt', 'Whatnot']) expect(u(n), n).toContain('Dracaufeu-ex')
  })
  it('Philibert et Fnac : seulement pour les produits scellés', () => {
    expect(u('Fnac')).toBe('')
    expect(u('Fnac', buyLinks('pokemon', 'display Nuit Noire', 'fr', '', 5, { sealed: true }))).toContain('Nuit%20Noire')
  })
})
