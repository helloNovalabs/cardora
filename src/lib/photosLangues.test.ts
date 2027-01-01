// @ts-expect-error node n'a pas ses types dans l'appli
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { picIn, type LangPics } from './photosLangues'

const all = JSON.parse(readFileSync('public/data/photos-langues.json', 'utf8')) as LangPics
test('chaque photo annoncée existe, et aucun fichier ne traîne', () => {
  for (const [lang, l] of Object.entries(all)) {
    const own = Object.keys(l).filter(id => l[id] === 1)
    for (const id of own) expect(existsSync(`public${picIn(all, lang, Number(id))}`), `${lang} ${id}`).toBe(true)
    if (own.length) expect(readdirSync(`public/emballages/${lang}`).length).toBe(own.length)
  }
})
test('la photo est celle de la langue demandée, jamais une autre', () => {
  expect(picIn(all, 'fr', 251264264)).toBe('')
  expect(picIn(all, 'pt', 565632)).toBe('')
  for (const lang of ['de', 'es', 'it']) for (const [id, v] of Object.entries(all[lang])) if (v !== 1) expect(picIn(all, lang, Number(id))).toMatch(new RegExp(`^https://www\\.pokemon\\.com/.*cms2-${lang}-${lang}/.*-${lang}\\.png$`))
})
test('Yu-Gi-Oh! : la réédition des 25 ans ne prend pas la place du booster d’origine', () => {
  // le booster français de 2002 a sa propre photo ; Le Maître des Magies n'a pour l'instant que celle de la réédition
  expect(all.fr[478122]).toBe(1)
  expect(all.fr[181264]).toBe(1)
  expect(readFileSync('public/emballages/fr/181264.webp').equals(readFileSync('public/emballages/fr/478122.webp'))).toBe(false)
  expect(all.fr[131075]).toBeUndefined()
})
test('en français, la liste des produits montre la même photo que la fiche', () => {
  for (const f of readdirSync('public/data/produits/fr') as string[]) {
    const rows = JSON.parse(readFileSync(`public/data/produits/fr/${f}`, 'utf8')) as [number, string, string, string, string | 0 | 1][]
    for (const r of rows) if (f !== 'pokemonjp.json' && all.fr[r[0]] === 1) expect(r[4], `${f} ${r[2]}`).toBe(`/emballages/fr/${r[0]}.webp`)
  }
})
