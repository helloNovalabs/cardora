import { useEffect, useState } from 'react'
import { frSets, isFr, setToFr } from './frNames'
import { listSets, loadSet } from './games'
import { splitKey } from './progress'
import { getState } from './store'
import { parentSet } from './subSeries'
import type { GameId, SetInfo } from './types'

/** Combien de cartes compte chaque extension, son logo et son nom. Le nombre vient de la liste des extensions, sinon de l'extension elle-même
 *  (beaucoup de jeux ne le donnent pas) : compté une fois, puis gardé deux semaines sur l'appareil. */
const KEEP = 'cardora-totaux', DAYS = 14
type Kept = Record<string, [n: number, day: number]>
const today = () => Math.floor(Date.now() / 864e5)
let kept: Kept | null = null
const known = (): Kept => {
  if (!kept) try { const v = JSON.parse(localStorage.getItem(KEEP) ?? '{}'); kept = v && typeof v === 'object' && !Array.isArray(v) ? v as Kept : {} } catch { kept = {} }
  return kept!
}
export function learnTotal(key: string, n: number) {
  if (!n) return
  known()[key] = [n, today()]
  try { localStorage.setItem(KEEP, JSON.stringify(kept)) } catch { /* rien */ }
}
const fresh = (key: string) => { const x = known()[key]; return Array.isArray(x) && x[0] > 0 && today() - x[1] < DAYS ? x[0] : 0 }

const names = (game: GameId) => (isFr() && !['pokemon', 'pokemonzh'].includes(game) ? frSets(game).catch(() => new Map<string, string>()) : Promise.resolve(null))

export interface SetBook { ready: boolean; total: (key: string) => number; set: (key: string, name?: string) => SetInfo }

/** `games` : les jeux dont on veut les noms ; `keys` : les extensions dont on veut aussi le nombre de cartes. */
export function useSetBook(games: GameId[], keys: string[]): SetBook {
  const g = [...new Set(games)].sort().join(','), k = keys.join('|')
  const [lists, setLists] = useState<{ g: string; by: Map<string, SetInfo> }>({ g: '', by: new Map() })
  const [done, setDone] = useState<string | null>(null)
  const [, redraw] = useState(0)
  useEffect(() => {
    let live = true
    const by = new Map<string, SetInfo>()
    Promise.all((g ? g.split(',') as GameId[] : []).map(async game => {
      const [l, fr] = await Promise.all([listSets(game).catch((): SetInfo[] => []), names(game)])
      for (const s of l) by.set(`${game}:${s.id}`, fr ? { ...s, name: setToFr(s.name, fr) } : s)
    })).then(() => { if (live) setLists({ g, by }) })
    return () => { live = false }
  }, [g])

  const ok = lists.g === g
  const listed = (key: string) => {
    const { game, setId } = splitKey(key), s = lists.by.get(key)
    // Une extension avec des séries spéciales : seul son classeur donne le vrai nombre
    const own = s && !s.subs?.length ? s.last ?? s.total : 0
    const mine = getState().followed.find(f => f.game === game && parentSet(f.setId) === setId)?.total ?? 0
    return own ? Math.max(own, mine) : 0
  }
  const total = (key: string) => fresh(key) || listed(key)
  useEffect(() => {
    if (!ok) return
    let live = true
    const todo = keys.filter(key => !total(key))
    const stop = window.setTimeout(() => { if (live) setDone(k) }, 6000)
    const next = async (): Promise<void> => {
      const key = todo.shift()
      if (!key || !live) return
      const { game, setId } = splitKey(key)
      await loadSet(game, setId).then(d => learnTotal(key, d.cards.length)).catch(() => { /* pas de liste : on montre seulement combien il en a */ })
      if (live) redraw(n => n + 1)
      return next()
    }
    Promise.all([next(), next(), next(), next()]).then(() => { window.clearTimeout(stop); if (live) setDone(k) })
    return () => { live = false; window.clearTimeout(stop) }
  }, [ok, k])

  return { ready: ok && done === k, total, set: (key, name) => lists.by.get(key) ?? { id: splitKey(key).setId, name: name || splitKey(key).setId, total: 0 } }
}
