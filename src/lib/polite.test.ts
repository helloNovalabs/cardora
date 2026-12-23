import { expect, test } from 'vitest'
import { BLOCKED, makePolite } from './polite'

const S = 'https://api.scryfall.com/cards/search?q=e%3Alea'
/** Une fausse horloge : attendre avance l'heure tout de suite. */
const world = (codes: number[] = [], online = true) => {
  let now = 1000
  const at: number[] = []
  const go = makePolite({ now: () => now, wait: async ms => { now += ms }, online: () => online,
    get: async () => { at.push(now); const c = codes.shift() ?? 200; if (!c) throw new TypeError('Failed to fetch'); return { status: c } as Response } })
  return { go, at }
}

test('les recherches Scryfall sont espacées d’une demi-seconde, les autres sites non', async () => {
  const w = world()
  await Promise.all([w.go(S), w.go(S), w.go(S)])
  expect(w.at[1] - w.at[0]).toBeGreaterThanOrEqual(500)
  expect(w.at[2] - w.at[1]).toBeGreaterThanOrEqual(500)
  const o = world()
  await Promise.all([o.go('https://exemple.fr/a'), o.go('https://exemple.fr/b')])
  expect(o.at[0]).toBe(o.at[1])
})
test('après un blocage, on attend puis on réessaie une seule fois', async () => {
  const w = world([429])
  expect((await w.go(S)).status).toBe(200)
  expect(w.at[1] - w.at[0]).toBeGreaterThanOrEqual(BLOCKED)
  const n = world([429, 429, 200])
  expect((await n.go(S)).status).toBe(429)
  expect(n.at).toHaveLength(2)
})
test('un blocage caché par le navigateur est attendu aussi, mais pas une vraie coupure', async () => {
  const w = world([0])
  expect((await w.go(S)).status).toBe(200)
  expect(w.at[1] - w.at[0]).toBeGreaterThanOrEqual(BLOCKED)
  const off = world([0], false)
  await expect(off.go(S)).rejects.toThrow()
  expect(off.at).toHaveLength(1)
})
