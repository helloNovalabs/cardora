import { useState, type CSSProperties } from 'react'
import { picFallback, picInLang } from '../lib/games'
import type { Card } from '../lib/types'
import { sportColors, sportPhoto } from '../lib/sport'

/** L'image d'une carte, ou son dessin quand il n'y a pas de photo (foot, F1). */
export function CardFace({ card: given, big = false }: { card: Card; big?: boolean }) {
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
  if (card.game === 'foot' || card.game === 'f1') return <SportFace card={card} big={big} />
  return <div className="noimg"><b>{card.name}</b><span>n° {card.number}</span></div>
}

const broken = new Set<string>()
/** La vraie photo de la vignette ; si elle n'existe pas, le dessin aux couleurs de l'équipe. */
function SportFace({ card, big }: { card: Card; big: boolean }) {
  const src = sportPhoto(card)
  const [bad, setBad] = useState(() => !src || broken.has(src))
  if (bad) return <SportCard card={card} big={big} />
  return <img className="sc-photo" src={src} alt="" loading="lazy" draggable={false} referrerPolicy="no-referrer" onError={() => { broken.add(src); setBad(true) }} />
}

const initials = (n: string) => n.split(/[\s-]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase()
const last = (n: string) => { const p = n.split(' '); return p.length > 1 ? p.slice(1).join(' ') : n }

/** Carte dessinée aux couleurs de l'équipe : vignette Panini (foot) ou carte chromée (F1). */
export function SportCard({ card, big = false }: { card: Card; big?: boolean }) {
  const [a, b] = sportColors(card)
  const k = card.extra?.k
  const style = { '--a': a, '--b': b } as CSSProperties
  if (card.game === 'foot') {
    return (
      <div className={'sc sc-foot' + (big ? ' big' : '') + (k ? ' k-' + k : '')} style={style}>
        <span className="sc-band" />
        <span className="sc-code">{card.extra?.code}</span>
        <span className="sc-no">{card.number.replace(/^[A-Z]+\s/, '')}</span>
        {k === 'crest' ? (
          <span className="sc-crest"><b>{card.extra?.code}</b></span>
        ) : k === 'team' ? (
          <span className="sc-team">{Array.from({ length: 11 }, (_, i) => <i key={i} />)}</span>
        ) : k === 'history' ? (
          <span className="sc-cup"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 20h8"/></svg></span>
        ) : (
          <span className="sc-player"><i className="head" /><i className="body" /><b>{initials(card.name)}</b></span>
        )}
        <span className="sc-name">
          <b>{k === 'crest' || k === 'team' || k === 'history' ? card.name : last(card.name)}</b>
          <small>{card.extra?.team}{card.rarity && k !== 'crest' && k !== 'team' ? `, ${card.rarity}` : ''}</small>
        </span>
      </div>
    )
  }
  return (
    <div className={'sc sc-f1' + (big ? ' big' : '')} style={style}>
      <span className="sc-chrome" />
      <span className="sc-stripe" />
      <span className="sc-no">#{card.number}</span>
      {card.extra?.rc && <span className="sc-rc">RC</span>}
      <span className="sc-car"><i /></span>
      <span className="sc-big">{initials(card.name)}</span>
      <span className="sc-name">
        <b>{card.name}</b>
        <small>{card.extra?.sub}</small>
      </span>
    </div>
  )
}
