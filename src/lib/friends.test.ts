import { expect, it } from 'vitest'
import { arrange, flipTrade, friendValue, newsCount, okPhoto, readBanner, readCover, readCard, readCircle, readFriendCards, safePic, suggestPseudo, tradeOf } from './friendData'
import { drawn, hold, START, zoomAt } from './crop'
import { packTrade } from './share'

const U = (n: number) => `00000000-0000-4000-8000-00000000000${n}`
const card = (id: string, more = {}) => ({ key: `pokemon:${id}`, game: 'pokemon', id, setId: 'sv1', number: '1', name: 'Carte ' + id, image: 'https://assets.tcgdex.net/fr/sv/sv1/1/low.webp', ...more })
const link = packTrade({ give: [{ game: 'pokemon', set: 'sv1', id: 'a', qty: 1 }], get: [{ game: 'pokemon', set: 'sv1', id: 'b', qty: 2 }], cash: 5 })

it('propose un pseudo possible à partir de l’ancien', () => {
  expect(suggestPseudo('  Sam  Collec ')).toBe('Sam_Collec')
  expect(suggestPseudo('Zoé 🔥 92')).toBe('Zoé__92')
  expect(suggestPseudo('🔥')).toBe('')
  expect(suggestPseudo('a'.repeat(30))).toHaveLength(20)
})

it('n’ouvre que des photos venant des sites connus', () => {
  expect(safePic('https://assets.tcgdex.net/fr/sv/sv1/1/low.webp')).not.toBe('')
  expect(safePic('https://tcgplayer-cdn.tcgplayer.com/product/1_400w.jpg')).not.toBe('')
  for (const bad of ['https://mechant.fr/x.png', 'https://tcgdex.net.mechant.fr/x.png', 'https://faux-tcgdex.net/x.png', 'http://assets.tcgdex.net/x.png', 'https://a@assets.tcgdex.net/x', 'javascript:alert(1)', 'data:image/svg+xml,x', '//mechant.fr/x', 3, null]) expect(safePic(bad)).toBe('')
  expect(okPhoto('data:image/jpeg;base64,AAAA')).toBe(true)
  expect(okPhoto('data:image/svg+xml;base64,AAAA')).toBe(false)
  expect(okPhoto('data:image/jpeg;base64,' + 'A'.repeat(60000))).toBe(false)
})

it('écarte les cartes mal écrites', () => {
  expect(readCard(card('a'))?.name).toBe('Carte a')
  expect(readCard(card('a', { image: 'https://mechant.fr/x.png' }))?.image).toBe('')
  expect(readCard(card('../../x'))).toBeNull()
  expect(readCard(card('a', { game: 'inconnu' }))).toBeNull()
  expect(readCard(card('a', { key: 'magic:a' }))).toBeNull()
  expect(readCard(card('a', { extra: { ph: '../x', k: 'crest" onload' } }))?.extra).toEqual({ team: '', sub: '', rc: false, code: '' })
  for (const bad of [null, 'x', [], {}]) expect(readCard(bad)).toBeNull()
})

it('lit la page Amis, et laisse de côté ce qui ne va pas', () => {
  const c = readCircle({
    me: { pseudo: 'Sam', photo: null, show: false, code: U(9) },
    friends: [{ id: U(1), pseudo: 'Lea', photo: 'https://mechant.fr/x.png', show: true }, { id: 'x', pseudo: 'Max' }, { id: U(2), pseudo: '<b>' }],
    asked: [{ id: U(3), pseudo: 'Tom', photo: null }], sent: null,
    trades: [{ id: U(4), mine: false, who: U(1), link, status: 'new', at: '2026-12-21T10:00:00Z' }, { id: U(5), mine: true, who: U(1), link, status: 'yes', at: '' }, { id: U(6), who: U(7), link, status: 'new' }, { id: U(8), who: U(1), link: '#e=x', status: 'new' }],
  })
  expect(c.friends).toEqual([{ id: U(1), pseudo: 'Lea', photo: null, show: true }])
  expect(c.me).toEqual({ pseudo: 'Sam', photo: null, show: false, code: U(9) })
  expect(c.trades.map(t => t.id)).toEqual([U(4), U(5)])
  expect(newsCount(c, new Set())).toBe(3)
  expect(newsCount(c, new Set([U(5)]))).toBe(2)
  expect(readCircle(null)).toEqual({ me: null, friends: [], asked: [], sent: [], trades: [] })
})

it('un échange se lit toujours de mon côté', () => {
  const t = { id: U(4), who: U(1), link, status: 'new' as const, at: 0 }
  const got = tradeOf({ ...t, mine: false })!, sent = tradeOf({ ...t, mine: true })!
  expect(sent.give.map(x => 'id' in x && x.id)).toEqual(['a'])
  expect(sent.cash).toBe(5)
  expect(got).toEqual(flipTrade(sent))
  expect(got.cash).toBe(-5)
})

it('trouve ce qu’on peut s’échanger', () => {
  const his = readFriendCards({ cards: [{ card: card('a'), qty: 2, price: { value: 3, currency: 'EUR' } }, { card: card('b'), qty: 1, price: { value: 9, currency: 'EUR' }, by: 'PSA', g: '10' }], wish: [{ card: card('c') }, { card: card('z') }] })!
  expect(his.cards.map(c => c.card.id)).toEqual(['b', 'a'])
  expect(his.cards.map(friendValue)).toEqual([null, 3])
  const r = arrange(his, [{ card: card('c') }, { card: card('d') }], new Set(['pokemon:a']))
  expect(r.get.map(x => x.card.id)).toEqual(['a'])
  expect(r.give.map(x => x.card.id)).toEqual(['c'])
  expect(readFriendCards(null)).toBeNull()
})

it('la photo couvre toujours le cadre', () => {
  expect(drawn(400, 200, 1)).toEqual({ w: 2, h: 1 })
  expect(hold(400, 200, { z: 1, x: 9, y: 9 })).toEqual({ z: 1, x: 0.5, y: 0 })
  expect(hold(200, 200, { z: 99, x: 0, y: -9 })).toEqual({ z: 5, x: 0, y: -2 })
  const v = zoomAt(200, 200, START, 2, 0.25, 0)
  expect(v).toEqual({ z: 2, x: -0.25, y: 0 })
  expect(zoomAt(200, 200, v, 1, 0.25, 0)).toEqual(START)
})

it('une bannière ou une image de groupe : une photo JPEG pas trop lourde, ou une image d’un site de cartes', () => {
  const jpg = (n: number) => 'data:image/jpeg;base64,' + 'A'.repeat(n), card = 'https://assets.tcgdex.net/fr/sv/sv1/1/high.webp'
  expect(readBanner(jpg(100000))).toBe(jpg(100000)); expect(readBanner(card)).toBe(card)
  expect(readCover(jpg(50000))).toBe(jpg(50000)); expect(readCover(card)).toBe(card)
  expect(readBanner(jpg(150000))).toBeNull(); expect(readCover(jpg(60000))).toBe('')
  for (const bad of ['https://mechant.fr/x.png', 'data:image/svg+xml;base64,AAAA', 'javascript:alert(1)', '', null]) { expect(readBanner(bad)).toBeNull(); expect(readCover(bad)).toBe('') }
})
