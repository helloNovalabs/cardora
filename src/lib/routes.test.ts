import { expect, test } from 'vitest'
import html from '../../index.html?raw'
import map from '../../public/sitemap.xml?raw'
import server from '../../vercel.json?raw'
import app from '../App.tsx?raw'
import { gameInFr, PICK_GAMES } from './games'
import { knownPath, PARTS } from './routes'
import { fullTitle, HOME_TITLE, pageName } from './title'

const routes = [...app.matchAll(/<Route path="(\/[^"]*)"/g)].map(m => m[1].replace(/:\w+/g, 'x'))
const vercel = JSON.parse(server)
const open = new RegExp(`^${vercel.rewrites.at(-1).source}$`)

test('chaque page de l’appli est connue, ouverte par le serveur, et a son titre', () => {
  expect(routes.length).toBeGreaterThan(30)
  for (const r of routes.filter(r => r !== '/')) {
    expect(knownPath(r), r).toBe(true)
    expect(open.test(r), r).toBe(true)
    expect(pageName(r), r).toBeTruthy()
  }
})
test('les deux listes d’adresses sont les mêmes, sans page oubliée', () => {
  expect(vercel.rewrites.at(-1).source).toContain(`(?:${PARTS.join('|')})(?:/`)
  const used = new Set([...routes.map(r => r.split('/')[1]), 'decouvrir', ''])
  expect(PARTS.filter(p => !used.has(p))).toEqual([])
})
test('une adresse inconnue ou un fichier absent ne reçoit pas l’appli à la place', () => {
  for (const p of ['/nimporte-quoi', '/jeuxx', '/assets/a.js', '/produits/absent.webp', '/api/x']) expect(open.test(p), p).toBe(false)
  for (const p of ['/carte/pokemon/sv03.5/sv03.5-199', '/jeux/pokemon/', '/produits/pokemon/etb']) expect(open.test(p), p).toBe(true)
  expect(knownPath('/nimporte-quoi')).toBe(false)
})
test('les titres', () => {
  expect(fullTitle('Catalogue')).toBe('Catalogue | Cardora')
  expect(pageName('/collection/scelle')).toBe('Mon scellé')
  expect(html).toContain(`<title>${HOME_TITLE}</title>`)
})
test('le plan du site : des pages qui existent, et tous les jeux proposés en français', () => {
  const urls = [...map.matchAll(/<loc>https:\/\/cardora-ecru\.vercel\.app([^<]*)<\/loc>/g)].map(m => m[1])
  expect(urls.filter(u => !knownPath(u))).toEqual([])
  expect(new Set(urls).size).toBe(urls.length)
  const games = PICK_GAMES.filter(gameInFr)
  for (const g of games) expect(urls, g.id).toContain(`/jeux/${g.id}`)
  for (const g of games.filter(g => g.tcg)) expect(urls, g.id).toContain(`/produits/${g.id}`)
})
