import { afterEach, expect, it, vi } from 'vitest'
import { GET, tcgPath } from '../api/tcg'

afterEach(() => vi.unstubAllGlobals())

it('ne laisse passer que les fichiers utiles', () => {
  expect(tcgPath('https://a.b/api/tcg?p=63/groups')).toBe('63/groups')
  expect(tcgPath('https://a.b/api/tcg?p=3%2F1528%2Fproducts')).toBe('3/1528/products')
  expect(tcgPath('https://a.b/tcg/3/1528/prices')).toBe('3/1528/prices')
  for (const p of ['', '../x', '63', '63/groups/../../y', 'https://autre.fr', '3/1528/autre']) expect(tcgPath('https://a.b/api/tcg?p=' + encodeURIComponent(p))).toBe(null)
})

it('donne le nom de l’appli, et ne garde jamais une erreur en mémoire', async () => {
  const f = vi.fn(async () => new Response('{"results":[1]}'))
  vi.stubGlobal('fetch', f)
  const r = await GET(new Request('https://a.b/api/tcg?p=63/groups', { headers: { 'User-Agent': 'Mozilla/5.0' } }))
  expect((f.mock.calls[0] as unknown[])[0]).toBe('https://tcgcsv.com/tcgplayer/63/groups')
  expect(((f.mock.calls[0] as unknown[])[1] as { headers: Record<string, string> }).headers['User-Agent']).toMatch(/^Cardora\//)
  expect(await r.json()).toEqual({ results: [1] })
  expect(r.headers.get('Cache-Control')).toContain('s-maxage')
  vi.stubGlobal('fetch', async () => new Response('bloqué', { status: 401 }))
  const e = await GET(new Request('https://a.b/api/tcg?p=63/groups'))
  expect([e.status, e.headers.get('Cache-Control')]).toEqual([502, 'no-store'])
})
