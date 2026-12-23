import { useEffect, useRef, useState } from 'react'
import { gameMeta, isTcgOnly } from '../lib/games'
import { tcgCover, tcgCoverCached, tcgSets } from '../lib/tcg'
import type { GameId, SetInfo } from '../lib/types'

/** Où chercher le booster : Pokémon Chine prend celui de la même extension japonaise (même code). */
export const catOf = (game: GameId) => (game === 'pokemonzh' ? 85 : gameMeta(game)?.tcg)
const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')
const groupsWait = new Map<number, Promise<SetInfo[]>>()

/** Trouve l'extension TCGplayer qui correspond (même id, même code ou même nom). */
export async function groupFor(game: GameId, set: SetInfo): Promise<string | null> {
  const cat = catOf(game)
  if (!cat) return null
  if (isTcgOnly(game)) return set.id // déjà un id TCGplayer
  if (set.id.startsWith('tcg-')) return set.id.slice(4) // promo Pokémon venue de TCGplayer
  if (!groupsWait.has(cat)) groupsWait.set(cat, tcgSets(cat))
  const groups = await groupsWait.get(cat)!
  const id = norm(set.id), name = norm(set.name), code = norm(set.code ?? ''), alt = norm(set.alt ?? '')
  // Nom TCGplayer sans son préfixe (« ME06: Delta Reign » → « Delta Reign »)
  const bare = (n: string) => norm(n.replace(/^[A-Za-z0-9&]+:\s*/, ''))
  const g = groups.find(x => norm(x.code ?? '') === id || (code && norm(x.code ?? '') === code))
    ?? groups.find(x => norm(x.name) === name || bare(x.name) === name)
    ?? (alt ? groups.find(x => norm(x.name) === alt || bare(x.name) === alt) : undefined)
  return g?.id ?? null
}

/** L'image d'une extension sans logo : son booster (ou sa boîte) TCGplayer, chargée quand la tuile arrive à l'écran. */
export function SetCover({ game, set, fallback }: { game: GameId; set: SetInfo; fallback: React.ReactNode }) {
  const cat = catOf(game)
  const [src, setSrc] = useState<string | undefined>(() => (cat && isTcgOnly(game) ? tcgCoverCached(cat, set.id) : undefined))
  const [bad, setBad] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (src !== undefined || !cat || !ref.current) return
    let live = true
    const io = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      const g = await groupFor(game, set).catch(() => null)
      const url = g ? await tcgCover(cat, g) : ''
      if (live) setSrc(url)
    }, { rootMargin: '200px' })
    io.observe(ref.current)
    return () => { live = false; io.disconnect() }
  }, [cat, game, set, src])
  if (src && !bad) return <span className="set-cover"><img src={src} alt="" loading="lazy" onError={() => setBad(true)} /></span>
  return <span ref={ref} className="set-cover-wait">{fallback}</span>
}
