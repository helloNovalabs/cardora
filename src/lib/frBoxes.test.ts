// @ts-expect-error node n'a pas ses types dans l'appli
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { boxKind, boxPic, boxSoon, type FrBox } from './frBoxes'

const list = JSON.parse(readFileSync('public/data/coffrets-fr.json', 'utf8')) as FrBox[]
it('range les coffrets par type', () => {
  expect(boxKind('Coffret Dresseur d’élite Nuit Noire')).toBe('etb')
  expect(boxKind('Lot de boosters Nuit Noire')).toBe('lot')
  expect(boxKind('Mini-boîte 30ᵉ Anniversaire')).toBe('boite')
  expect(boxKind('Boîte surprise Évolutions Prismatiques')).toBe('collection')
  expect(boxKind('Deck Combat de Ligue Méga-Lucario-ex')).toBe('deck')
  expect(boxKind('Collection Création de deck')).toBe('collection')
})
it('sait ce qui n’est pas encore sorti', () => {
  const now = new Date('2026-12-21T12:00:00')
  expect(boxSoon('1e trimestre 2027', now)).toBe(true)
  expect(boxSoon('4e trimestre 2026', now)).toBe(false)
  expect(boxSoon('', now)).toBe(false)
})
it('chaque coffret a un nom, une image et une seule fiche de prix', () => {
  for (const b of list) { expect(b.n).toBeTruthy(); expect(boxPic(b)).toMatch(/^https:\/\/www\.pokemon\.com\/static-assets\/.*169.*\.png$/) }
  const src = list.map(b => b.src).filter(Boolean)
  expect(new Set(src).size).toBe(src.length)
})
