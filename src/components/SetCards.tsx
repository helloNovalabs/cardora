import { useEffect, useRef, useState } from 'react'
import { loadSet } from '../lib/games'
import type { GameId, SetInfo } from '../lib/types'

/** Une extension sans logo ni photo de boîte : trois de ses cartes, chargées quand la tuile arrive à l'écran.
 *  S'il n'y a aucune photo de carte non plus, « fallback » (le logo du jeu en discret). */
export function SetCards({ game, set, fallback }: { game: GameId; set: SetInfo; fallback: React.ReactNode }) {
  const [pics, setPics] = useState<string[] | null>(null)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!ref.current) return
    let live = true
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      loadSet(game, set.id)
        .then(d => { if (live) setPics(d.cards.filter(c => c.image).slice(0, 3).map(c => c.image)) })
        .catch(() => live && setPics([]))
    }, { rootMargin: '200px' })
    io.observe(ref.current)
    return () => { live = false; io.disconnect() }
  }, [game, set.id])
  if (pics && pics.length > 0) return <span className="pf">{pics.map(u => <img key={u} src={u} alt="" loading="lazy" referrerPolicy="no-referrer" />)}</span>
  return <span ref={ref} className="set-cards-wait">{pics ? fallback : null}</span>
}
