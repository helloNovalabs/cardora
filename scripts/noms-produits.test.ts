import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { familyOf, readProduct } from '../src/lib/nomsProduits'

const json = (f: string) => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url), 'utf8'))
const table = json('noms-produits.json') as Record<string, [string, string?]>
const list = json('produits/fr/pokemon.json') as [number, string, string, string, string | number][]

test('chaque photo citée existe, chaque renvoi montre un numéro', () => {
  for (const [id, [, pic]] of Object.entries(table)) if (pic) expect(pic[0] === '=' ? /^=\d+$/.test(pic) : existsSync(new URL(`../public/produits/${pic}`, import.meta.url)), id).toBe(true)
})
test('le catalogue français : un nom par produit, jamais deux fois le même', () => {
  const names = list.map(r => r[2].toLowerCase())
  expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([])
})
test('plus de mots anglais dans les noms français', () => {
  const en = /\b(the|and|with|tin|box|chest|bundle|day|night|launch|legends?|powers?|forces of|friends|showcase|checklane|emerald|sandstorm|species|phantoms|unseen|card)\b|(?<!pin|let|mcdonald)['’]s\b/i
  expect(list.map(r => r[2]).filter(n => en.test(n))).toEqual([])
})
test('photo et famille', () => {
  expect(readProduct(['Boîte Légendes Azur – Dialga-ex', '628094.webp'])).toEqual({ name: 'Boîte Légendes Azur – Dialga-ex', pic: '/produits/628094.webp' })
  expect(readProduct(['', '=12']).pic).toContain('12')
  expect(familyOf('Boîte Légendes Azur – Dialga-ex')).toBe('Boîte Légendes Azur')
})
