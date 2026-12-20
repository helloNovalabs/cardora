import { describe, expect, it } from 'vitest'
import { missingFromTcg } from './games'
import { shelfOf } from './shelves'
import type { SetInfo } from './types'

const s = (id: string, name: string, date: string, code = id): SetInfo => ({ id, name, total: 0, date, code })

describe('extensions prises chez TCGplayer (Lorcana, Yu-Gi-Oh!)', () => {
  const have = [s('1', 'The First Chapter', '2023-08-18'), s('D23', 'D23 Collection', '2024-08-09'), s('Q3', "Hunny Rescue – Illumineer's Quest", '2026-10-02')]
  const tcg = [
    s('1', 'The First Chapter', '2023-08-18', '1'),
    s('100', "Illumineer's Quest: The Great Hunny Rescue", '2026-10-02', 'Q3'),
    s('200', "Illumineer's Quest: Palace Heist", '2025-06-06', 'Q2'),
    s('300', 'D23 Promos', '2022-09-11', 'D23'),
    s('400', 'Sans code', '2020-01-01', ''),
  ]
  it('ajoute seulement ce qui manque, avec un id « tcg-<groupe> »', () => {
    expect(missingFromTcg(have, tcg).map(x => x.id)).toEqual(['tcg-200', 'tcg-300'])
  })
  it('même code mais deux ans d’écart : deux extensions différentes', () => {
    expect(missingFromTcg(have, tcg).find(x => x.code === 'D23')?.name).toBe('D23 Promos')
  })
  it('même nom (code différent) : déjà là', () => {
    expect(missingFromTcg([s('LOB', 'Legend of Blue Eyes White Dragon', '2002-03-08')], [s('9', 'Legend of Blue-Eyes White Dragon', '2002-03-08', 'LOB-EN')])).toEqual([])
  })
  it('les éditions spéciales Yu-Gi-Oh! vont avec les coffrets', () => {
    expect(shelfOf('yugioh', { name: 'Cosmo Blazer SE', code: 'CBLZ-ENSE' })).toBe('Coffrets et éditions spéciales')
    expect(shelfOf('yugioh', { name: 'Speed Duel: Battle City Finals', code: 'SBC2' })).toBe('Speed Duel')
  })
})
