import { expect, it } from 'vitest'
import { fillPics, fromTwin, twinPic } from './twins'
import { readBands, readCard, readCircle, readGroup, safePic } from './friendData'
import { sportPhoto, sportPlayer, sportSet } from './sport'
import type { Card } from './types'

const files = import.meta.glob('../data/twins/*.json', { eager: true, import: 'default' }) as Record<string, Record<string, number | string>>
it('chaque image retrouvée vient d’un site connu', async () => {
  for (const [f, d] of Object.entries(files)) {
    const game = f.split('/').pop()!.replace('.json', ''), cards = Object.keys(d).map(id => ({ key: `${game}:${id}`, game, id, setId: 'x', number: '1', name: 'x', image: '' }) as Card)
    await fillPics(game, cards)
    for (const c of cards) expect(safePic(c.image), c.key).toBe(c.image)
  }
})
it('une carte qui a déjà son image la garde, une carte inconnue reste vide', async () => {
  const id = Object.keys(files['../data/twins/onepiece.json'])[0]
  const c = (image: string, i = id) => ({ key: 'onepiece:' + i, game: 'onepiece', id: i, setId: 'x', number: '1', name: 'x', image }) as Card
  const l = [c(''), c('https://a/b.jpg'), c('', 'inconnue')]
  expect(await fillPics('onepiece', l)).toBe(1)
  expect(l[0].image).toBe(twinPic(l[0])); expect(fromTwin(l[0])).toBe(true)
  expect(l[1].image).toBe('https://a/b.jpg'); expect(fromTwin(l[1])).toBe(false); expect(l[2].image).toBe('')
})
it('sport : une autre version de la carte est montrée entière, une autre collection seulement comme portrait', async () => {
  const { cards } = await sportSet('basket', 'ls-topps-chrome-basketball-2024-2025')
  const other = cards.find(c => c.extra?.tw?.startsWith('*'))!, same = cards.find(c => c.extra?.tw && !c.extra.tw.startsWith('*'))!
  expect(sportPhoto(other)).toBe(''); expect(sportPlayer(other)).toMatch(/^https:\/\/www\.laststicker\.com\/i\/cards\/\d+\/[^/]+\.jpg$/)
  expect(sportPhoto(same)).toMatch(/laststicker/); expect(sportPlayer(same)).toBe('')
  expect(readCard(other)?.extra?.tw).toBe(other.extra!.tw)
  expect(readCard({ ...other, extra: { tw: '*1/../../x' } })?.extra?.tw).toBeUndefined()
})
const U = (n: number) => `00000000-0000-4000-8000-00000000000${n}`
it('groupes : rien n’est cru sur parole', () => {
  const b = readBands({ groups: [{ id: U(1), name: 'Potes\u202e', boss: U(2), show: true, members: [U(2), 'x'], waiting: 2 }, { id: 'non', name: 'x' }], asked: [{ id: U(3), name: 'Ligue', by: 'Ana', n: 4 }], people: [{ id: U(2), pseudo: 'Bob', photo: 'https://x', show: true }, { id: U(4), pseudo: '<b>' }] })
  expect(b).toEqual({ groups: [{ id: U(1), name: 'Potes', boss: U(2), show: true, members: [U(2)], waiting: 2 }], invites: [{ id: U(3), name: 'Ligue', by: 'Ana', n: 4 }], mates: [{ id: U(2), pseudo: 'Bob', photo: null, show: true }] })
  expect(readBands(null)).toEqual({ groups: [], invites: [], mates: [] })
  expect(readGroup(null)).toBeNull()
  expect(readGroup({ get: [{ who: U(2), card: null }], trades: [{ id: U(1), from: U(2), to: U(3), link: '#e=zz', at: '2026-12-22' }] })).toEqual({ get: [], give: [], trades: [] })
  expect(readCircle({ trades: [] }, b.mates).trades).toEqual([])
})
