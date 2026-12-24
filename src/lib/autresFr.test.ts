// @ts-expect-error node:fs sans ses types : le test tourne dans Node
import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Card, GameId } from './types'

vi.mock('./i18n', async o => ({ ...(await o<typeof import('./i18n')>()), getAppLang: () => 'fr' }))
const c = (game: GameId, name: string, number: string, setName?: string): Card => ({ key: `${game}:${name}`, game, id: '1', setId: '1', number, name, setName, image: 'https://tcgplayer-cdn.tcgplayer.com/product/1_400w.jpg' })

describe('noms français des autres jeux', () => {
  beforeEach(() => { vi.stubGlobal('fetch', async (u: string) => ({ ok: true, status: 200, json: async () => JSON.parse(readFileSync('public' + u, 'utf8')) })) })
  it('Star Wars : la carte, sa variante et son extension', async () => {
    const { cardsToFr } = await import('./frNames')
    const [a, b] = await cardsToFr([c('swu', 'Luke Skywalker - Faithful Friend', '005/252', 'Spark of Rebellion'), c('swu', 'Superlaser Blast (Hyperspace)', '310/252', 'Spark of Rebellion')])
    expect(a.name).toBe('Luke Skywalker – Ami fidèle'); expect(a.setName).toBe('Étincelle de Rébellion'); expect(a.en).toBe('Luke Skywalker - Faithful Friend')
    expect(b.name).toBe('Tir de Superlaser (hyperespace)')
  })
  it('Flesh and Blood : nom et photo français, seulement pour les cartes imprimées en français', async () => {
    const { cardsToFr } = await import('./frNames')
    const [a, b] = await cardsToFr([c('fab', 'Savage Feast (Red)', '1HP019'), c('fab', 'Savage Feast (Red)', 'WTR013')])
    expect(a.name).toBe('Festin Sauvage (rouge)'); expect(a.image).toBe('/fr/fab/1HP019.webp')
    expect(b.name).toBe('Savage Feast (rouge)'); expect(b.image).toContain('tcgplayer')
  })
  it('Final Fantasy : par le numéro ; Yu-Gi-Oh! : les cartes récentes', async () => {
    const { cardsToFr } = await import('./frNames')
    expect((await cardsToFr([c('fftcg', 'Red Mage', '1-003C')]))[0].name).toBe('Mage rouge')
    expect((await cardsToFr([c('yugioh', 'Future Fusion Nova', '001')]))[0].name).toBe('Nova Fusion du Futur')
  })
  it('Riftbound : la carte, sa variante et son extension ; une carte pas encore traduite garde son nom', async () => {
    const { cardsToFr } = await import('./frNames')
    const l = await cardsToFr([c('riftbound', 'Jinx, Loose Cannon (Alternate Art)', '251', 'Origins'), c('riftbound', 'Pouty Poro', '13', 'Spiritforged'), c('riftbound', 'Bird // Gold', 'T1'), c('riftbound', 'Twilight Reveler', '20', 'Vendetta')])
    expect(l.map(x => x.name)).toEqual(['Jinx, Gâchette folle (illustration alternative)', 'Poro ronchon', 'Oiseau // PO', 'Twilight Reveler'])
    expect(l.map(x => x.setName)).toEqual(['Origines', 'Armes spirituelles', undefined, 'Vendetta'])
    expect([l[0].en, l[3].en]).toEqual(['Jinx, Loose Cannon (Alternate Art)', undefined])
  })
  it('One Piece : la photo française de la bonne version', async () => {
    const { onePieceFr } = await import('./frNames')
    const pics = JSON.parse(readFileSync('public/data/onepiece-photos.json', 'utf8')) as Record<string, string>
    expect(Object.keys(pics).length).toBeGreaterThan(1500)
    for (const f of new Set(Object.values(pics))) expect(() => readFileSync(`public/fr/op/${f}.webp`)).not.toThrow()
    const id = Object.keys(pics)[0]
    expect(onePieceFr({ ...c('onepiece', 'X', 'Y'), id }, {}, pics).image).toBe(`/fr/op/${pics[id]}.webp`)
    expect(onePieceFr({ ...c('onepiece', 'X', 'Y'), id: '0' }, {}, pics).image).toContain('tcgplayer')
  })
  it('chaque photo annoncée existe', () => {
    const f = JSON.parse(readFileSync('public/data/autres-fr.json', 'utf8')) as { fab: { cards: Record<string, [string, string]> } }
    for (const [, id] of Object.values(f.fab.cards)) expect(() => readFileSync(`public/fr/fab/${id}.webp`)).not.toThrow()
  })
})
