import { describe, expect, it, vi } from 'vitest'
import type { ScanRead } from './scanTypes'

// Un jeu de 40 extensions : la carte est dans une vieille extension dont le numéro ne dit rien
const sets = Array.from({ length: 40 }, (_, i) => ({ id: String(i), name: `Extension ${i}`, code: i === 30 ? 'HNT' : `Z${i}`, total: 0 }))
const cards: Record<string, { number: string; name: string }[]> = {
  2: [{ number: '021', name: 'General Grievous' }],
  35: [{ number: '021/100', name: 'Eravana (Foil)' }], 36: [{ number: '021/300', name: 'Eravana' }],
  30: [{ number: 'HNT129', name: 'Cut Deep (Yellow)' }],
}
const opened: string[] = []
vi.mock('./games', () => ({ canSearch: () => false, gameMeta: () => ({ tcg: 79 }), listSets: async () => [], searchCards: async () => [] }))
vi.mock('./tcg', () => ({
  tcgSets: async () => sets,
  tcgNames: async (_c: number, g: string) => { opened.push(g); return cards[g] ?? [] },
  tcgSet: async (game: string, _c: number, g: string) => ({ cards: (cards[g] ?? []).map((c, i) => ({ ...c, key: `${game}:${g}-${i}`, game, id: `${g}-${i}`, setId: g, image: '' })) }),
}))
const { identify, byCode } = await import('./identify')
const run = async (o: Partial<ScanRead>) => { opened.length = 0; const f = await identify({ kind: 'card', game: 'swu', confidence: 0.9, lang: 'en', ...o } as ScanRead); if (f.kind !== 'card') throw new Error(f.kind); return f }

describe('scan des autres jeux : toutes les extensions', () => {
  it('trouve une carte d’une vieille extension, avec le bon total imprimé', async () => {
    expect((await run({ name: 'Eravana', number: '21/100' })).sure?.id).toBe('35-0')
  })
  it('commence par l’extension dont le code est dans le numéro', async () => {
    expect(byCode('HNT129', sets)[0].id).toBe('30')
    expect((await run({ name: 'Cut Deep', number: 'HNT129' })).sure?.id).toBe('30-0')
    expect(opened.length).toBeLessThanOrEqual(10)
  })
  it('n’est jamais sûr quand seul le numéro correspond', async () => {
    expect((await run({ name: 'Inconnue', number: '021' })).sure).toBeNull()
  })
  it('un nom seulement en japonais ne fait pas ouvrir tout le jeu', async () => {
    expect((await run({ name: 'ピカチュウ', number: '021' })).sure).toBeNull()
    expect(opened).toEqual([])
  })
})
