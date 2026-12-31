import { useEffect, useState, type CSSProperties } from 'react'
import { getPokeLang } from '../lib/pokeLang'
import { gameColor, picFallback as anyFallback, picInLang } from '../lib/games'
import { dayMonth, t as tr } from '../lib/i18n'
import type { Card } from '../lib/types'
import { sportBrand, sportColors, sportCover, sportPhoto, sportPlayer, isSport, loadPortraits, portraitFile, portraitPage, portraitPic } from '../lib/sport'
import { foilStyle } from '../lib/mirror'
import { hasTwins, loadTwins, twinPic } from '../lib/twins'
import { GameLogo } from './Logos'

/** La photo de secours. Cartes françaises : jamais une photo anglaise à la place. */
const inFrench = (c: Card) => c.game === 'pokemon' && !c.langs?.length && getPokeLang() === 'fr'
const picFallback = (c: Card) => anyFallback(c).then(src => (inFrench(c) && /\/en\/|\/cms2\/|tcgplayer/.test(src) ? '' : src))

/** Le vrai motif d'une carte brillante, posé sur la photo de sa version Normale. */
export function FoilFace({ card, foil }: { card: Card; foil: string }) {
  const f = foilStyle(foil)
  return <span className={'vp mir ' + f.cls} style={{ '--clip': f.clip, '--art': f.art, '--mot': f.img ? `url(${f.img})` : 'none' } as CSSProperties}><PlainFace card={card} /></span>
}

/** L'image d'une carte, ou sa fiche dessinée quand il n'y a pas de photo (sport). */
export function CardFace({ card }: { card: Card; big?: boolean }) {
  return card.extra?.foil && card.image ? <FoilFace card={card} foil={card.extra.foil} /> : <PlainFace card={card} />
}
function PlainFace({ card: given }: { card: Card }) {
  const image = given.extra?.noFr ? '' : picInLang(given)
  const card = image === given.image ? given : { ...given, image }
  const [bad, setBad] = useState('')
  const [tries, setTries] = useState(0)
  const [alt, setAlt] = useState({ of: '', src: '' })
  // Trouvée sans photo par la recherche : la photo de la même carte ailleurs
  const bare = given.game === 'pokemon' && !image && !given.extra?.soon && !given.extra?.noFr
  useEffect(() => {
    if (!bare) return
    let live = true
    picFallback(given).then(src => { if (live && src) setAlt({ of: given.key, src }) }).catch(() => {})
    return () => { live = false }
  }, [bare, given.key])
  if (bare && alt.of === given.key && alt.src) return <img src={alt.src} alt="" loading="lazy" draggable={false} referrerPolicy="no-referrer" onError={() => setAlt({ of: '', src: '' })} />
  if (card.image && bad !== card.image) return <img src={card.image} alt="" loading="lazy" draggable={false} onLoad={e => {
    const i = e.currentTarget
    // « Image Coming Soon » de TCGplayer (400 × 229, plus allongée qu'aucune carte) : ce n'est pas une photo
    if (i.src.includes('tcgplayer') && i.naturalWidth > i.naturalHeight * 1.6) { setTries(2); setBad(card.image); return }
    i.classList.toggle('lying', i.naturalWidth > i.naturalHeight)
  }} onError={() => {
    const of = card.image
    setBad(of)
    if (given.game === 'fftcg' && of !== given.image) { setAlt({ of, src: given.image }); return }
    picFallback(card).catch(() => '').then(src => {
      if (src) setAlt({ of, src })
      // Un raté du réseau ou du site des photos : on redemande deux fois, puis on laisse la carte dessinée
      else if (tries < 2) window.setTimeout(() => { setTries(tries + 1); setBad(b => (b === of ? '' : b)) }, tries ? 9000 : 2000)
    })
  }} />
  // Photo introuvable : la même ailleurs (TCGplayer) ; sinon le nom et le numéro, jamais l'icône « image cassée »
  if (card.image && alt.of === card.image && alt.src) return <img src={alt.src} alt="" loading="lazy" draggable={false} referrerPolicy="no-referrer" onError={() => setAlt({ of: '', src: '' })} />
  if (isSport(card.game)) return <SportFace card={card} />
  return hasTwins(card.game) ? <TwinFace key={card.key} card={card} /> : <NoPic card={card} />
}

/** Pas d'image : la carte Cardora, aux couleurs du jeu. « Bientôt révélée » tant que l'extension n'est pas sortie. */
export function NoPic({ card }: { card: Card }) {
  const out = card.extra?.soon, soon = !!out && out > new Date().toISOString().slice(0, 10)
  return (
    <div className={'sc sk np' + (soon ? ' soon' : '')} style={{ '--team': gameColor(card.game) } as CSSProperties}>
      <span className="sk-art"><GameLogo game={card.game} /></span>
      {card.number && <span className="sk-no">{card.number}</span>}
      <span className="sk-txt"><b>{card.name}</b><small>{soon ? tr('Bientôt révélée') : tr(card.extra?.noFr || inFrench(card) ? 'Photo française à venir' : 'Photo à venir')}</small>{soon && out.length > 7 && <small className="np-d">{tr('Sort le {d}', { d: dayMonth(out) })}</small>}</span>
    </div>
  )
}
/** Une carte rangée avant qu'on ait retrouvé son image, ou dont l'adresse ne marche plus. */
function TwinFace({ card }: { card: Card }) {
  const [src, setSrc] = useState(() => twinPic(card))
  const [bad, setBad] = useState(false)
  useEffect(() => { let live = true; loadTwins(card.game).then(() => { if (live) setSrc(twinPic(card)) }); return () => { live = false } }, [card.key])
  return src && !bad ? <img src={src} alt="" loading="lazy" draggable={false} onError={() => setBad(true)} /> : <NoPic card={card} />
}

const broken = new Set<string>()
/** La vraie photo de la vignette ; si elle n'existe pas, sa fiche dessinée. */
function SportFace({ card }: { card: Card }) {
  const src = sportPhoto(card)
  const [bad, setBad] = useState(() => !src || broken.has(src))
  if (bad) return <SportCard card={card} />
  return <img className="sc-photo" src={src} alt="" loading="lazy" draggable={false} referrerPolicy="no-referrer" onError={() => { broken.add(src); setBad(true) }} />
}

/** Sous un portrait libre : son auteur et sa licence, comme le demande Wikimedia. */
export function PortraitCredit({ card }: { card: Card }) {
  const [f, setF] = useState('')
  useEffect(() => { let live = true; setF(''); if (!sportPlayer(card) && (card.extra?.ph === '-' || !sportPhoto(card))) loadPortraits().then(() => { if (live) setF(portraitFile(card)) }); return () => { live = false } }, [card.key])
  return f ? <a className="pt-by" href={portraitPage(f)} target="_blank" rel="noreferrer">{tr('Portrait : Wikimedia Commons, auteur et licence')}</a> : null
}
/** Pas encore de photo de cette carte : le même joueur pris sur une autre carte, sinon la photo de sa collection, le logo du sport, son numéro et son nom, aux couleurs de l'équipe. */
export function SportCard({ card }: { card: Card }) {
  const cover = sportCover(card), known = sportPlayer(card)
  const [face, setFace] = useState(() => (known ? '' : portraitFile(card)))
  useEffect(() => { if (known) return; let live = true; loadPortraits().then(() => { if (live) setFace(portraitFile(card)) }); return () => { live = false } }, [card.key, known])
  const player = known || (face && portraitPic(face))
  const [bad, setBad] = useState(false)
  const [noPlayer, setNoPlayer] = useState(false)
  const [a] = sportColors(card), brand = sportBrand(card), sub = card.extra?.team || (card.rarity && !/^(base|normale)$/i.test(card.rarity) ? card.rarity : '')
  return (
    <div className={'sc sk' + (player && !noPlayer ? (face ? ' who pt' : ' who') : cover && !bad ? '' : ' bare')} style={{ '--team': a } as CSSProperties}>
      {player && !noPlayer ? <span className="sk-art"><img src={player} alt="" loading="lazy" draggable={false} referrerPolicy="no-referrer" onError={() => setNoPlayer(true)} /></span>
        : cover && !bad && <span className="sk-art"><img src={cover} alt="" loading="lazy" draggable={false} referrerPolicy="no-referrer" onError={() => setBad(true)} /></span>}
      <span className="sk-no">{card.number}</span>
      {card.extra?.rc && <span className="sk-rc">RC</span>}
      <span className="sk-txt"><b>{card.name}</b>{sub && <small>{sub}</small>}{card.extra?.run && <small>{tr(card.extra.run === '1' ? 'Exemplaire unique' : 'Limitée à {n}', { n: card.extra.run })}</small>}</span>
      {brand ? <span className="sk-brand">{brand}</span> : <GameLogo game={card.game} />}
    </div>
  )
}
