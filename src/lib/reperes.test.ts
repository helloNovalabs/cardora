import { expect, it } from 'vitest'
// @ts-expect-error node n'a pas ses types dans l'appli
import { readFileSync } from 'node:fs'
import { readSecours, type Secours } from './secours'
import { counted } from './store'

const all = JSON.parse(readFileSync('public/data/prix-reperes.json', 'utf8')) as Record<string, Exclude<Secours, ['l', number, number, number]>>
it('chaque repère est un vrai montant, dit comme un repère', () => {
  expect(Object.keys(all).length).toBeGreaterThan(4000)
  for (const [k, x] of Object.entries(all)) { if ((x[0] as string) === 'l') { expect(x.slice(1).every(n => Number(n) > 0), k).toBe(true); continue } const p = readSecours(x); expect(p.value, k).toBeGreaterThan(0); expect(['like', 'west', 'sale', 'ask', 'min', undefined], k).toContain(p.est); if (!'sb'.includes(x[0])) expect(p.updated, k).toMatch(/^202\d-\d\d-\d\d$/) }
})
it('le prix européen d’une carte chinoise ne compte pas dans la collection', () => expect(counted(readSecours(['e', 5, '2026-12-26']))).toBeNull())
it('un prix Cardmarket d’un petit jeu est un vrai prix, et une vente seule est dite « pas fiable »', () => {
  expect(readSecours(['c', 5, '2026-12-27'])).toEqual({ value: 5, currency: 'EUR', source: 'Cardmarket', updated: '2026-12-27' })
  expect(readSecours(['c', 200, '2026-12-27', 1]).thin).toBe(true)
})
