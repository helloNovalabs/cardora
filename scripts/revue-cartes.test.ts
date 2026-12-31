import { expect, it } from 'vitest'
import { sportBrand, sportName } from '../src/lib/sport'
import { isSealed } from '../src/lib/tcg'
import { scPic } from '../src/lib/frNames'
import type { Card } from '../src/lib/types'

it('le tirage et RC collés au nom sont mis à part, les vrais codes restent', () => {
  expect(sportName('Héctor Fort19')).toEqual({ name: 'Héctor Fort', run: '19' })
  expect(sportName('Endrick5RC')).toEqual({ name: 'Endrick', run: '5', rc: true })
  expect(sportName('Noham KamaraRC')).toEqual({ name: 'Noham Kamara', rc: true })
  for (const n of ['Sticker UPG37', 'McLaren MCL39', 'WM12', 'Sticker 12', 'Kylian Mbappé', 'Team RC', 'Euro 2024']) expect(sportName(n), n).toEqual({ name: n })
  expect(sportName('Fritz-Walter-Stadion1', 'ls-panini-125-jahre-1fc-kaiserslautern').name).toBe('Fritz-Walter-Stadion1')
})
it('jamais le logo Panini, WWE ou NBA sur la carte d’une autre marque ou compétition', () => {
  const b = (game: string, setName: string, setId = 'x') => sportBrand({ game, setName, setId } as Card)
  expect(b('foot', 'Topps PSG 2025-2026')).toBe('Topps'); expect(b('foot', 'Panini Foot 2026')).toBe(''); expect(b('foot', 'Adrenalyn XL Ligue 1 2026-2027')).toBe('')
  expect(b('combat', 'Topps Royalty UFC 2025')).toBe('UFC'); expect(b('basket', 'Panini EuroLeague Top Class 2025-2026')).toBe('EuroLeague'); expect(b('basket', 'Panini NBA 2025')).toBe('')
})
it('un jouet, un coffret ou un deck n’est pas une carte', () => {
  for (const name of ['Core Bakugan Single Pack - Aurelus Pincitaur', 'Special Anniversary Box 2021 - SS4 Gogeta', 'TEKKEN 8 Clash Deck: JIN Kazama', 'Zenkai Series Tournament Pack Vol.4 (Winner)']) expect(isSealed({ name, r: 'None' }), name).toBe(true)
  for (const name of ['Petrification (Box Topper)', 'Kotenken Token', 'Active Player - Sinestro', 'Alabaster Box', 'Luxury Ball', 'Captain Pikachu', 'Token Card']) expect(isSealed({ name, r: 'None' }), name).toBe(false)
})
it('Magic : jamais l’image barrée « Localized Image Not Available »', () => {
  expect(scPic({ image_status: 'placeholder', image_uris: { normal: 'x' } })).toBe('')
  expect(scPic({ image_status: 'lowres', image_uris: { normal: 'x' } })).toBe('x')
})
