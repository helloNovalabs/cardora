// @ts-expect-error node n'a pas ses types dans l'appli
import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { lines, packTitle, shapeOf, withModel } from './packArt'
import { CATS, type Row } from './products'

it('écrit le nom sans le type : la forme de l’emballage le dit déjà', () => {
  expect(packTitle('Booster Héritage')).toBe('Héritage')
  expect(packTitle('Display de boosters Flamme Blanche – Deluxe')).toBe('Flamme Blanche – Deluxe')
  expect(packTitle('Coffret Fat Pack Les éclats d’Alara')).toBe('Les éclats d’Alara')
  expect(packTitle('Kit d’avant-première de guilde Le labyrinthe du dragon – Dimir')).toBe('Le labyrinthe du dragon – Dimir')
  expect(packTitle('Booster')).toBe('Booster')
  expect(packTitle(withModel('Deck Champion Héritage (Ashe)'))).toBe('Héritage – Ashe')
})
it('coupe entre les mots, sans en perdre', () => {
  expect(lines('Le labyrinthe du dragon – Dimir', 12)).toEqual(['Le', 'labyrinthe', 'du dragon –', 'Dimir'])
  expect(lines('un deux trois quatre cinq', 5, 3)).toEqual(['un', 'deux', 'trois…'])
})
it('chaque catégorie a une forme, et aucun produit sans photo n’a une face vide', () => {
  for (const [id] of CATS) expect(shapeOf(id)).toBeTruthy()
  for (const l of ['fr', 'en']) for (const f of readdirSync(`public/data/produits/${l}`)) {
    for (const r of JSON.parse(readFileSync(`public/data/produits/${l}/${f}`, 'utf8')) as Row[]) if (!r[4]) expect(packTitle(r[2]).length, r[2]).toBeGreaterThan(2)
  }
})
