import { describe, expect, it } from 'vitest'
import { SUBS, isSubSeries, officialPic, mainPic, matchTcg } from './subSeries'

describe('séries spéciales rangées dans leur extension', () => {
  it('chaque extension connaît ses séries spéciales', () => {
    expect(SUBS['swsh12.5']).toEqual(['swsh12.5gg'])
    expect(SUBS['swsh4.5']).toEqual(['swsh4.5sv'])
    expect(SUBS.swsh12).toEqual(['swsh12tg'])
    expect(isSubSeries('swsh12.5gg')).toBe(true)
    expect(isSubSeries('swsh12.5')).toBe(false)
    expect(SUBS.ex10).toEqual(['exu'])
    expect(isSubSeries('sve')).toBe(false)
  })
  it('photo officielle dans la bonne langue', () => {
    expect(officialPic('swsh12.5gg-GG01', 'fr')).toBe('https://assets.pokemon.com/assets/cms2-fr-fr/img/cards/web/SWSH12PT5GG/SWSH12PT5GG_FR_GG01.png')
    expect(officialPic('swsh4.5sv-SV122', 'fr')).toMatch(/SWSH45SV_FR_SV122\.png$/)
    expect(officialPic('sma-SV1', 'en')).toBe('https://assets.pokemon.com/assets/cms2/img/cards/web/SMA/SMA_EN_SV1.png')
    expect(officialPic('sv01-001', 'fr')).toBeUndefined()
    expect(mainPic('dp1-1', 'fr')).toMatch(/cms2-fr-fr.*DP1\/DP1_FR_1\.png$/)
    expect(mainPic('dp1-1', 'en')).toBeUndefined()
    expect(mainPic('sv01-001', 'fr')).toBeUndefined()
    expect(officialPic('swsh12tg-TG01', 'ja')).toBeUndefined()
  })
  it('photo TCGplayer : par numéro, sinon par nom anglais, sinon par place', () => {
    const tcg = [{ number: 'GG02/GG70', name: 'Toxtricity', image: 'b' }, { number: 'GG01/GG70', name: 'Hisuian Voltorb', image: 'a' }]
    expect(matchTcg({ localId: 'GG01', en: 'Hisuian Voltorb' }, 0, tcg)).toBe('a')
    const old = [{ number: '4/102', name: 'Charizard', image: 'c' }, { number: '5/109', name: 'Delcatty', image: 'd' }]
    expect(matchTcg({ localId: '002', en: 'Delcatty' }, 1, old)).toBe('d')
    expect(matchTcg({ localId: '001', en: 'Dracaufeu?' }, 0, old)).toBe('c')
    const unown = [{ number: 'A/28', name: 'Unown (A)', image: 'ua' }, { number: '?/28', name: 'Unown (?)', image: 'uq' }]
    expect(matchTcg({ localId: '%3F', en: 'Unown' }, 0, unown)).toBe('uq')
  })
  it('photos françaises au numéro particulier', () => {
    const at = 'https://assets.pokemon.com/'
    expect(officialPic('cel25cc-CC002', 'fr')).toBe(at + 'assets/cms2-fr-fr/img/cards/web/CEL25C/CEL25C_FR_4_A.png')
    expect(officialPic('cel25cc-CC016', 'fr')).toContain('FR_15_A4.png')
    expect(officialPic('30th-c-005', 'fr')).toBe(at + 'static-assets/content-assets/cms2-fr-fr/img/cards/web/30TH-C/30TH-C_FR_5.png')
    expect(mainPic('mep-010', 'fr')).toContain('/MEP/MEP_FR_10.png')
    expect(mainPic('hgss2-TWO', 'fr')).toContain('HGSS2_FR_96.png')
    expect(mainPic('mep-032', 'fr')).toBeUndefined()
    expect(mainPic('smp-SM04', 'fr')).toBe('/fr/smp/SM04.webp')
    expect(officialPic('exu-%3F', 'fr')).toBe('/fr/exu/q.webp')
    expect(mainPic('smp-SM01', 'fr')).toContain('SMP_FR_SM01.png')
  })
})
