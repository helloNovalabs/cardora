import { isSport } from './sport'
import { loadSet, pokemonDetail } from './games'
import { getState, relabel, updatePrices } from './store'
import type { Price } from './types'

/** Remet à jour le prix de TOUTES les cartes de la collection (avant, seulement en ouvrant leur extension).
 *  Pokémon : carte par carte. Autres jeux : une extension à la fois. Foot et F1 n'ont pas de prix. */
const KEY = 'cardora-prices-at-2'
const DAY = 20 * 3600 * 1000
export const pricesAt = () => Number(localStorage.getItem(KEY) || 0)

/** Les cartes rangées avant d'avoir leur nom français (Magic, Lorcana, One Piece) : on le pose une fois, sans toucher au reste. */
export async function frenchNames() {
  const { isFr } = await import('./frNames')
  if (!isFr()) return
  const { cardsToFr, hasFr } = await import('./frNames')
  const s = getState(), all = [...Object.values(s.owned), ...Object.values(s.wish ?? {})].map(x => x.card).filter(c => hasFr(c.game) && !c.en)
  for (const game of new Set(all.map(c => c.game))) {
    const list = all.filter(c => c.game === game)
    for (let i = 0; i < Math.min(list.length, 120); i += 12) {
      const part = list.slice(i, i + 12)
      const fr = await cardsToFr(part).catch(() => [])
      relabel(fr.filter(c => c.en))
    }
  }
}

let job: Promise<void> | null = null
type Prog = (done: number, total: number) => void
const listeners = new Set<Prog>()
export const onRefresh = (f: Prog) => { listeners.add(f); return () => { listeners.delete(f) } }
export const refreshing = () => job != null

export function refreshPrices(force = false): Promise<void> {
  if (job) return job
  if (!force && Date.now() - pricesAt() < DAY) return Promise.resolve()
  job = (async () => {
    await frenchNames().catch(() => {})
    const owned = Object.values(getState().owned).filter(o => !isSport(o.card.game))
    const tcgPoke = (o: { card: { game: string; id: string } }) => o.card.game === 'pokemon' && /^\d+$/.test(o.card.id) // promos venues de TCGplayer
    const poke = owned.filter(o => o.card.game === 'pokemon' && !tcgPoke(o))
    const sets = [...new Set(owned.filter(o => o.card.game !== 'pokemon' || tcgPoke(o)).map(o => `${o.card.game}|${o.card.setId}`))]
    const total = poke.length + sets.length
    let done = 0
    const tick = () => { done++; listeners.forEach(f => f(done, total)) }
    listeners.forEach(f => f(0, total))
    const found: Record<string, Price> = {}
    const flush = () => { if (Object.keys(found).length) { updatePrices({ ...found }); for (const k in found) delete found[k] } }

    const tasks: (() => Promise<void>)[] = [
      ...poke.map(o => async () => {
        const { price } = await pokemonDetail(o.card.id)
        if (price.value != null) found[o.card.key] = price
      }),
      ...sets.map(gs => async () => {
        const [game, setId] = gs.split('|')
        const d = await loadSet(game, setId)
        for (const o of owned) if (o.card.game === game && o.card.setId === setId && d.prices[o.card.key]?.value != null) found[o.card.key] = d.prices[o.card.key]
      }),
    ]
    let i = 0
    await Promise.all(Array.from({ length: 5 }, async () => {
      while (i < tasks.length) {
        const t = tasks[i++]
        try { await t() } catch { /* source en panne : on garde l'ancien prix */ }
        tick()
        if (done % 10 === 0) flush()
      }
    }))
    flush()
    // Moyennes 7 et 30 jours pour les jeux dont la source n'en donne pas (One Piece, Lorcana…) et pour le scellé
    await import('./history').then(m => m.fillFromHistory()).catch(() => {})
    localStorage.setItem(KEY, String(Date.now()))
  })().finally(() => { job = null; listeners.forEach(f => f(-1, 0)) })
  return job
}
