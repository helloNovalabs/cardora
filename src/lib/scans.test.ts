import { beforeEach, describe, expect, it } from 'vitest'
import { readBonus, readPeek } from './friendData'
import { mergeStates } from './merge'
import { addSealedItem, dropScans, editScan, getState, logScans, MAX_SCANS, type ScanItem, type State } from './store'

const item = (name: string): ScanItem => ({ game: 'pokemon', setName: 'Évolutions Prismatiques', name, kind: 'etb', src: 'tcg/1/2' })
const base: State = { owned: {}, followed: [] } as unknown as State
beforeEach(() => dropScans((getState().scans ?? []).map(x => x.id)))

describe('mes scans', () => {
  it('garde les plus récents d’abord, 60 au plus', () => {
    logScans(Array.from({ length: MAX_SCANS + 5 }, (_, i) => ({ item: item('n' + i) })))
    expect(getState().scans).toHaveLength(MAX_SCANS)
    const [id] = logScans([{ item: item('dernier') }])
    expect(getState().scans![0]).toMatchObject({ id, item: { name: 'dernier' } })
  })
  it('se marque comme rangé, puis s’enlève', () => {
    const [id] = logScans([{ item: item('coffret') }])
    editScan(id, { done: 'sealed' })
    expect(getState().scans![0].done).toBe('sealed')
    dropScans([id])
    expect((getState().scans ?? []).some(x => x.id === id)).toBe(false)
  })
  it('un scan rangé sur un appareil l’est sur l’autre', () => {
    const a = { ...base, scans: [{ id: 'x', at: 2, item: item('x') }] }, b = { ...base, scans: [{ id: 'x', at: 2, item: item('x'), done: 'sealed' as const }, { id: 'y', at: 1, item: item('y') }] }
    for (const m of [mergeStates(a, b), mergeStates(b, a)]) expect(m.scans!.map(x => [x.id, x.done])).toEqual([['x', 'sealed'], ['y', undefined]])
  })
})
it('un produit scellé scanné arrive dans le scellé avec sa quantité et son prix payé', () => {
  const n = getState().sealed?.length ?? 0
  addSealedItem(item('Coffret'), null, 2, 55.5)
  expect(getState().sealed).toHaveLength(n + 1)
  expect(getState().sealed!.find(x => x.name === 'Coffret' || x.src === 'tcg/1/2')).toMatchObject({ qty: 2, buy: 55.5 })
})
it('réponses illisibles du serveur : pas de cadeau ni de groupe inventés', () => {
  for (const v of [null, undefined, 'x']) { expect(readBonus(v)).toBeNull(); expect(readPeek(v)).toBeNull() }
})
