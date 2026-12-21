import type { Card } from '../lib/types'
import { picInLang } from '../lib/games'

/** Le halo d'un bloc : les couleurs de tes propres cartes, très floues, derrière un voile clair. Rien n'est inventé : pas de carte, pas de couleur. */
export function Ambient({ cards }: { cards: Card[] }) {
  const pics = cards.map(picInLang).filter(Boolean).slice(0, 3)
  if (!pics.length) return null
  return <span className="amb" aria-hidden>{pics.map((src, i) => <img key={src + i} src={src} alt="" className={'n' + i} draggable={false} onError={e => { e.currentTarget.style.display = 'none' }} />)}</span>
}
