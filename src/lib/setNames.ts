import { useEffect, useState } from 'react'
import { listSets } from './games'
import type { Card } from './types'

/** Nom de l'extension d'une carte, même pour une envie gardée sans lui (anciennes recherches Pokémon : seulement le code). */
export function useSetName(cards: Card[]) {
  const need = cards.some(c => c.game === 'pokemon' && !c.setName)
  const [names, setNames] = useState<Map<string, string> | null>(null)
  useEffect(() => {
    if (!need || names) return
    let live = true
    listSets('pokemon').then(l => { if (live) setNames(new Map(l.map(x => [x.id, x.name]))) }).catch(() => {})
    return () => { live = false }
  }, [need, names])
  return (c: Card) => c.setName ?? (c.game === 'pokemon' ? names?.get(c.setId) : undefined)
}
