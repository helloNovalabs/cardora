import { useEffect, useState, type CSSProperties } from 'react'
import { t as tr } from '../lib/i18n'
import { loadStarPrice, starPic, starPrice, stars } from '../lib/stars'

/** Des cartes tenues en main, une par jeu. On en touche une (ou on la survole) : elle sort de la main, avec son prix du jour.
 *  Elles s'ouvrent en éventail une seule fois, à l'arrivée. Styles dans src/auth.css. */
export function CardHand() {
  const STARS = stars()
  const [pick, setPick] = useState(3), [open, setOpen] = useState(false), [, seen] = useState(0)
  const star = STARS[pick], price = starPrice(star), mid = (STARS.length - 1) / 2
  useEffect(() => { const id = window.setTimeout(() => setOpen(true), 120); return () => window.clearTimeout(id) }, [])
  useEffect(() => { let live = true; if (!starPrice(star)) loadStarPrice(star).then(() => { if (live) seen(n => n + 1) }); return () => { live = false } }, [star])
  return (
    <div className="eve">
      <div className={'eve-fan' + (open ? ' open' : '')} role="group" aria-label={tr('Des cartes et leur prix du jour')}>
        {STARS.map((s, i) => (
          <button key={s.id} type="button" className={'eve-c' + (i === pick ? ' on' : '')} style={{ '--k': i - mid, zIndex: i } as CSSProperties} aria-pressed={i === pick} aria-label={`${s.name}, ${s.from}`}
            onPointerEnter={e => { if (e.pointerType === 'mouse') setPick(i) }} onFocus={() => setPick(i)} onClick={() => setPick(i)}>
            <img src={starPic(s)} alt="" draggable={false} />
          </button>
        ))}
      </div>
      <p className="eve-cap" key={pick}><span><b>{star.name}</b> {star.from}</span>{price && <strong>{price}</strong>}</p>
    </div>
  )
}
