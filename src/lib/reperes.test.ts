import { expect, it } from 'vitest'
// @ts-expect-error node n'a pas ses types dans l'appli
import { readFileSync } from 'node:fs'
import { readSecours, type Secours } from './secours'
import { counted } from './store'

const all = JSON.parse(readFileSync('public/data/prix-reperes.json', 'utf8')) as Record<string, Exclude<Secours, ['l', number, number, number]>>
it('chaque repère est un vrai montant, dit comme un repère', () => {
  expect(Object.keys(all).length).toBeGreaterThan(4000)
  for (const [k, x] of Object.entries(all)) { const p = readSecours(x); expect(p.value, k).toBeGreaterThan(0); expect(['like', 'west'], k).toContain(p.est) }
})
it('le prix européen d’une carte chinoise ne compte pas dans la collection', () => expect(counted(readSecours(['e', 5, '2026-12-26']))).toBeNull())
