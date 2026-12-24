import { gameMeta, listSets, pokemonDetail, pokeJson } from './games'
import { tcgSet, tcgSets } from './tcg'
import { cachedJson } from './cache'
import { USD_TO_EUR, counted } from './store'
import { getPokeLang } from './pokeLang'
import type { Card, GameId, Price, SetInfo } from './types'

export interface MarketCard { card: Card; price: Price; trend: number | null }

const RARES = ['Illustration spéciale rare', 'Méga Hyper Rare', 'Hyper rare', 'Magnifique rare']
const RECENT_SETS = 16
const MAX = 48
const done = new Map<string, MarketCard[]>()
const running = new Map<string, Promise<MarketCard[]>>()
export const marketCached = () => done.get(getPokeLang()) ?? null

/** Les cartes rares des dernières extensions, avec leurs vrais prix Cardmarket. */
export function marketCards(onProgress?: (l: MarketCard[]) => void): Promise<MarketCard[]> {
  const lang = getPokeLang()
  const known = done.get(lang)
  if (known) return Promise.resolve(known)
  if (running.has(lang)) return running.get(lang)!
  const job = (async () => {
    const sets = (await listSets('pokemon')).filter(s => !s.id.startsWith('tcg-')).slice(0, RECENT_SETS).map(s => s.id)
    const lists = await Promise.all(RARES.map(r => cachedJson<{ id: string }[]>(`https://api.tcgdex.net/v2/fr/cards?rarity=eq:${encodeURIComponent(r)}`, 72).catch(() => [])))
    const setOf = (id: string) => id.slice(0, id.lastIndexOf('-'))
    const ids = [...new Set(lists.flat().map(c => c.id))].filter(id => sets.includes(setOf(id)))
      .sort((a, b) => sets.indexOf(setOf(a)) - sets.indexOf(setOf(b))).slice(0, MAX)
    const out: MarketCard[] = []
    let i = 0
    await Promise.all(Array.from({ length: 6 }, async () => {
      while (i < ids.length) {
        const id = ids[i++]
        try {
          const d = await pokeJson<{ id: string; localId: string; name: string; image?: string; rarity?: string; set: { id: string; name: string } }>(`/cards/${encodeURIComponent(id)}`, 12)
          const { price } = await pokemonDetail(id)
          if (!d.image || price.value == null || price.value < 3) continue
          const trend = price.avg7 && price.avg30 ? ((price.avg7 - price.avg30) / price.avg30) * 100 : null
          out.push({ card: { key: `pokemon:${d.id}`, game: 'pokemon', id: d.id, setId: d.set.id, setName: d.set.name, number: d.localId, name: d.name, rarity: d.rarity, image: `${d.image}/low.webp` }, price, trend })
          if (out.length % 6 === 0) onProgress?.([...out])
        } catch { /* carte sans données : on passe */ }
      }
    }))
    done.set(lang, out)
    onProgress?.([...out])
    return out
  })().finally(() => running.delete(lang))
  running.set(lang, job)
  return job
}

// ---------- Tous les jeux : les cartes les plus chères des dernières sorties (TCGplayer) ----------
export interface TopCard { card: Card; usd: number; setName: string }
export interface SetCost { set: SetInfo; full: number; n: number; best: TopCard | null }
const tops = new Map<string, Promise<{ cards: TopCard[]; sets: SetCost[] }>>()

/** Les 4 dernières extensions sorties d'un jeu : leurs cartes les plus chères, et ce que coûte le set complet. */
export function gameTop(game: GameId) {
  if (!tops.has(game)) {
    const job = (async () => {
      const cat = gameMeta(game)?.tcg
      if (!cat) return { cards: [], sets: [] }
      const today = new Date().toISOString().slice(0, 10)
      // Rangées par ordre d'ajout chez TCGplayer (leurs dates sont parfois changées pour de vieilles extensions)
      const all = (await tcgSets(cat)).filter(s => (s.date ?? '') <= today).sort((a, b) => Number(b.id) - Number(a.id))
      const cards: TopCard[] = []
      const sets: SetCost[] = []
      for (const s of all.slice(0, 8)) {
        if (sets.length >= 4) break
        const d = await tcgSet(game, cat, s.id).catch(() => null)
        if (!d) continue
        const priced = d.cards.map(c => ({ card: c, usd: (counted(d.prices[c.key]) ?? 0) / USD_TO_EUR, setName: s.name })).filter(x => x.usd > 0)
        if (priced.length < 10) continue // promos, lots : pas une vraie extension
        priced.sort((a, b) => b.usd - a.usd)
        cards.push(...priced.slice(0, 12))
        sets.push({ set: s, full: priced.reduce((n, x) => n + x.usd, 0), n: d.cards.length, best: priced[0] ?? null })
      }
      cards.sort((a, b) => b.usd - a.usd)
      return { cards: cards.slice(0, 12), sets }
    })()
    job.catch(() => tops.delete(game))
    tops.set(game, job)
  }
  return tops.get(game)!
}

/** Pokémon : les extensions dont les cartes rares montent ou baissent (moyenne des cartes suivies). */
export function setIndex(list: MarketCard[]) {
  const by = new Map<string, MarketCard[]>()
  for (const m of list) if (m.trend != null) by.set(m.card.setId, [...(by.get(m.card.setId) ?? []), m])
  return [...by.entries()].filter(([, l]) => l.length >= 2).map(([setId, l]) => ({
    setId, setName: l[0].card.setName ?? setId, n: l.length,
    trend: l.reduce((n, m) => n + m.trend!, 0) / l.length,
    value: l.reduce((n, m) => n + (m.price.value ?? 0), 0),
    pics: [...l].sort((a, b) => (b.price.value ?? 0) - (a.price.value ?? 0)).slice(0, 3).map(m => m.card),
  })).sort((a, b) => b.trend - a.trend)
}
