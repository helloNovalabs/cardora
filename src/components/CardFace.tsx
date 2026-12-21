import { useState, type CSSProperties } from 'react'
import { picFallback, picInLang } from '../lib/games'
import type { Card } from '../lib/types'
import { sportColors, sportCover, sportPhoto, isSport } from '../lib/sport'
import { GameLogo } from './Logos'

/** L'image d'une carte, ou sa fiche dessinée quand il n'y a pas de photo (sport). */
export function CardFace({ card: given }: { card: Card; big?: boolean }) {
  const image = picInLang(given)
  const card = image === given.image ? given : { ...given, image }
  const [bad, setBad] = useState('')
  const [alt, setAlt] = useState({ of: '', src: '' })
  if (card.image && bad !== card.image) return <img src={card.image} alt="" loading="lazy" draggable={false} onError={() => {
    const of = card.image
    setBad(of)
    picFallback(card).then(src => { if (src) setAlt({ of, src }) })
  }} />
  // Photo introuvable : la même ailleurs (TCGplayer) ; sinon le nom et le numéro, jamais l'icône « image cassée »
  if (card.image && alt.of === card.image && alt.src) return <img src={alt.src} alt="" loading="lazy" draggable={false} referrerPolicy="no-referrer" onError={() => setAlt({ of: '', src: '' })} />
  if (isSport(card.game)) return <SportFace card={card} />
  return <div className="noimg"><b>{card.name}</b><span>n° {card.number}</span></div>
}

const broken = new Set<string>()
/** La vraie photo de la vignette ; si elle n'existe pas, sa fiche dessinée. */
function SportFace({ card }: { card: Card }) {
  const src = sportPhoto(card)
  const [bad, setBad] = useState(() => !src || broken.has(src))
  if (bad) return <SportCard card={card} />
  return <img className="sc-photo" src={src} alt="" loading="lazy" draggable={false} referrerPolicy="no-referrer" onError={() => { broken.add(src); setBad(true) }} />
}

/** Pas encore de photo de cette carte : la photo de sa collection, le logo du sport, son numéro et son nom, aux couleurs de l'équipe. */
export function SportCard({ card }: { card: Card }) {
  const cover = sportCover(card)
  const [bad, setBad] = useState(false)
  const [a] = sportColors(card), sub = card.extra?.team || (card.rarity && !/^(base|normale)$/i.test(card.rarity) ? card.rarity : '')
  return (
    <div className={'sc sk' + (cover && !bad ? '' : ' bare')} style={{ '--team': a } as CSSProperties}>
      {cover && !bad && <span className="sk-art"><img src={cover} alt="" loading="lazy" draggable={false} referrerPolicy="no-referrer" onError={() => setBad(true)} /></span>}
      <span className="sk-no">{card.number}</span>
      {card.extra?.rc && <span className="sk-rc">RC</span>}
      <span className="sk-txt"><b>{card.name}</b>{sub && <small>{sub}</small>}</span>
      <GameLogo game={card.game} />
    </div>
  )
}
