import { expect, it } from 'vitest'
import { readFeed, type GroupCard } from './friendData'
import { findDeals, groupNews } from './friendFeed'
import { packTrade } from './share'
import { toLink, total } from './trade'
import type { Owned } from './store'

const U = (n: number) => `00000000-0000-4000-8000-00000000000${n}`, LEA = U(1), TOM = U(2)
const card = (id: string) => ({ key: `pokemon:${id}`, game: 'pokemon' as const, id, setId: 'sv1', number: '1', name: 'Carte ' + id, image: 'https://assets.tcgdex.net/fr/sv/sv1/1/low.webp' })
const eur = (v: number | null) => (v == null ? null : { value: v, currency: 'EUR' as const, source: 'essai' })
const his = (who: string, id: string, v: number | null, tag?: string): GroupCard => ({ who, card: card(id), qty: 1, price: eur(v), ...(tag ? { tag } : {}) })
const mine = (l: [string, number | null, number?][]) => Object.fromEntries(l.map(([id, v, qty = 1]) => [`pokemon:${id}`, { card: card(id), qty, price: eur(v), addedAt: 1 } as Owned]))
const none = new Set<string>()

it('trouve l’échange le plus juste, avec le plus de cartes voulues', () => {
  const [d] = findDeals({ get: [his(LEA, 'a', 50), his(LEA, 'b', 30)], give: [his(LEA, 'x', 60), his(LEA, 'y', 20)] }, mine([['x', 60], ['y', 20]]), none)
  expect(d).toMatchObject({ who: LEA, cash: 0, sure: true })
  expect([total(d.give), total(d.get)]).toEqual([80, 80])
})
it('complète avec un peu d’argent, du bon côté, jamais avec beaucoup', () => {
  const one = (a: number, b: number) => findDeals({ get: [his(LEA, 'a', b)], give: [his(LEA, 'x', a)] }, mine([['x', a]]), none)
  expect(one(80, 100)[0].cash).toBe(20)
  expect(one(100, 80)[0].cash).toBe(-20)
  expect(one(10, 100)).toEqual([])
})
it('donne une carte en double quand il ne cherche rien chez moi, jamais une carte seule', () => {
  const get = [his(LEA, 'a', 20)]
  expect(findDeals({ get, give: [] }, mine([['x', 20]]), none)).toEqual([])
  expect(findDeals({ get, give: [] }, mine([['x', 20, 2]]), none)[0]).toMatchObject({ spare: true, cash: 0 })
})
it('un prix qui manque n’est jamais inventé', () => {
  const [d] = findDeals({ get: [his(LEA, 'a', 900, 'PSA 10')], give: [his(LEA, 'x', 20)] }, mine([['x', 20]]), none)
  expect(d.sure).toBe(false)
  expect(d.get[0].market).toBeNull()
  expect(d.cash).toBe(0)
})
it('laisse tranquille un ami qui a déjà une proposition, et met les échanges sûrs devant', () => {
  const feed = { get: [his(LEA, 'a', null), his(TOM, 'b', 20)], give: [his(LEA, 'x', 20), his(TOM, 'x', 20)] }, own = mine([['x', 20]])
  expect(findDeals(feed, own, none).map(d => d.who)).toEqual([TOM, LEA])
  expect(findDeals(feed, own, new Set([TOM])).map(d => d.who)).toEqual([LEA])
})
it('un échange trouvé tient dans un lien', () => {
  const [d] = findDeals({ get: [his(LEA, 'a', 20)], give: [his(LEA, 'x', 20)] }, mine([['x', 20]]), none)
  expect(packTrade({ give: d.give.map(toLink), get: d.get.map(toLink), cash: d.cash })).toMatch(/^#e=/)
})
it('réunit les ajouts d’un même jour, la plus belle carte devant', () => {
  const t = new Date(2026, 11, 20, 12).getTime()
  const l = groupNews([{ ...his(LEA, 'a', 1), at: t }, { ...his(LEA, 'b', 9), at: t - 1000 }, { ...his(TOM, 'c', 5), at: t + 1000 }, { ...his(LEA, 'd', 3), at: t - 3 * 864e5 }])
  expect(l.map(x => [x.who, x.best.card.id, x.n])).toEqual([[TOM, 'c', 1], [LEA, 'b', 2], [LEA, 'd', 1]])
})
it('ne croit pas une nouvelle mal écrite', () => {
  const ok = { who: LEA, at: Date.now() - 1000, card: card('a'), qty: 1, price: eur(3) }
  expect(readFeed({ news: [ok, { ...ok, at: 'hier' }, { ...ok, who: 'x' }, { ...ok, at: Date.now() + 9e9 }], get: null })).toMatchObject({ news: [{ who: LEA }], get: [], give: [] })
  expect(readFeed({ news: [ok, { ...ok, card: null }] })!.news).toHaveLength(1)
  expect(readFeed(null)).toBeNull()
})
