import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Card } from './types'
import type { ScanRead } from './scanTypes'

const card = (id: string, setId: string, number: string, name: string): Card => ({ key: `pokemon:${id}`, game: 'pokemon', id, setId, number, name, image: '' })
let found: Card[] = []
let pages: Record<string, Card[]> = {}

vi.mock('./games', () => ({
  canSearch: () => false,
  gameMeta: () => ({ tcg: undefined }),
  listSets: async () => [
    { id: 'sv01', name: 'Écarlate et Violet', total: 198 },
    { id: 'tcg-23306', name: 'Collection McDonald’s 2023', total: 15 },
    { id: 'tcg-24938', name: 'Collection McDonald’s 2026', total: 0 },
  ],
  searchCards: async () => found,
  pokeJson: async () => { throw new Error('rien') },
  loadSet: async (_g: string, id: string) => ({ cards: pages[id] ?? [] }),
  swapPage: (id: string) => ({ '2023sv': 'tcg-23306' } as Record<string, string>)[id] ?? null,
}))
vi.mock('./tcg', () => ({ tcgSet: async (_g: string, _c: number, group: string) => ({ cards: pages['tcg-' + group] ?? [] }) }))

const { identify } = await import('./identify')
const read = (o: Partial<ScanRead>): ScanRead => ({ kind: 'card', game: 'pokemon', confidence: 0.9, lang: 'fr', ...o }) as ScanRead
const run = async (r: ScanRead) => { const f = await identify(r); if (f.kind !== 'card') throw new Error(f.kind); return f }

beforeEach(() => { found = []; pages = {} })

describe('scan : les collections prises chez TCGplayer', () => {
  it('McDonald’s : la carte trouvée chez TCGdex devient celle de la page du catalogue', async () => {
    found = [card('2023sv-6', '2023sv', '6', 'Pikachu')]
    pages['tcg-23306'] = [card('500', 'tcg-23306', '006/015', 'Pikachu'), card('501', 'tcg-23306', '007/015', 'Pawmi')]
    expect((await run(read({ name: 'Pikachu', number: '6/15' }))).sure?.key).toBe('pokemon:500')
  })
  it('une collection qui n’existe que chez TCGplayer est trouvée aussi', async () => {
    pages['tcg-24938'] = [card('900', 'tcg-24938', '003/015', 'Pikachu')]
    expect((await run(read({ name: 'Pikachu', number: '3/15' }))).top.map(c => c.key)).toEqual(['pokemon:900'])
  })
  it('le même numéro dans une autre extension ne cache plus la bonne carte', async () => {
    found = [card('sv01-3', 'sv01', '3', 'Pikachu')]
    pages['tcg-24938'] = [card('900', 'tcg-24938', '003/015', 'Pikachu')]
    expect((await run(read({ name: 'Pikachu', number: '3/15' }))).sure?.key).toBe('pokemon:900')
  })
  it('le même numéro sous un autre nom n’est pas proposé', async () => {
    pages['tcg-24938'] = [card('900', 'tcg-24938', '003/015', 'Miraidon')]
    expect((await run(read({ name: 'Pikachu', number: '3/15' }))).top).toEqual([])
  })
})
