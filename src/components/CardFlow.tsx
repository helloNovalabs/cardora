import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { t as tr } from '../lib/i18n'
import { loadStarPrice, starPic, starPrice, stars } from '../lib/stars'
import '../gate.css'

const WAIT = 3400
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Une carte par jeu, avec son prix du jour : elles sont là tout de suite, défilent seules, et on les fait glisser du doigt.
 *  Tout reste dans son cadre, quelle que soit la hauteur de l'écran. Styles dans src/gate.css. */
export function CardFlow() {
  const STARS = stars(), N = STARS.length
  const [at, setAt] = useState(0), [drag, setDrag] = useState(0), [auto, setAuto] = useState(true)
  const [, seen] = useState(0)
  const from = useRef<{ x: number; w: number } | null>(null), moved = useRef(false)
  const cur = ((at % N) + N) % N, star = STARS[cur], price = starPrice(star)

  // Le prix de la carte devant, et de la suivante
  useEffect(() => {
    let live = true
    for (const i of [cur, (cur + 1) % N]) if (!starPrice(STARS[i])) loadStarPrice(STARS[i]).then(() => { if (live) seen(n => n + 1) })
    return () => { live = false }
  }, [cur, STARS])
  // Une carte après l'autre, jusqu'à ce qu'on touche
  useEffect(() => {
    if (!auto || still()) return
    const tm = window.setInterval(() => { if (!document.hidden) setAt(a => a + 1) }, WAIT)
    return () => window.clearInterval(tm)
  }, [auto])

  const step = (d: number) => { setAuto(false); setAt(a => a + d) }
  const down = (e: PointerEvent<HTMLDivElement>) => {
    from.current = { x: e.clientX, w: e.currentTarget.clientWidth * .55 }; moved.current = false
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!from.current) return
    const dx = e.clientX - from.current.x
    if (!moved.current && Math.abs(dx) < 8) return
    if (!moved.current) { moved.current = true; setAuto(false); e.currentTarget.setPointerCapture(e.pointerId) }
    setDrag(Math.max(-1, Math.min(1, dx / from.current.w)))
  }
  const up = () => {
    if (!from.current) return
    from.current = null
    if (Math.abs(drag) > .18) step(drag < 0 ? 1 : -1)
    setDrag(0)
  }
  const key = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (d) { e.preventDefault(); step(d) }
  }

  return (
    <div className={'flow' + (drag ? ' drag' : '')} role="group" tabIndex={0} aria-label={tr('Des cartes et leur prix du jour')} onKeyDown={key}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {STARS.map((s, i) => {
        let d = (((i - at) % N) + N) % N
        if (d > N / 2) d -= N
        const x = d + drag, a = Math.abs(x)
        return (
          <div key={s.id} className={'flow-c' + (d ? '' : ' on')} onClick={() => { if (!moved.current && d) step(d) }}
            style={{ '--x': x, '--s': 1 - Math.min(a, 2.5) * .13, '--r': `${x * 7}deg`, zIndex: 20 - Math.round(a * 4 + Math.abs(d)), opacity: a < 1.5 ? 1 : Math.max(0, 2.5 - a) } as CSSProperties}>
            <img src={starPic(s)} alt={d ? '' : s.name} draggable={false} fetchPriority={i ? 'low' : 'high'} />
            {!d && <i className="flow-shine" aria-hidden />}
          </div>
        )
      })}
      <p className="flow-cap" key={cur}><span>{star.name}, {star.from}</span>{price && <b>{price}</b>}</p>
    </div>
  )
}
