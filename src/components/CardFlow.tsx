import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { t as tr } from '../lib/i18n'
import { pokeJson, pokemonDetail } from '../lib/games'
import { fmt } from '../lib/store'
import type { Price } from '../lib/types'
import { Logo } from './Brand'
import '../gate.css'

/** Série, extension et numéro de vraies cartes françaises. Leur nom et leur prix du jour sont lus à l'ouverture. */
const CARDS = [['sv', 'sv03.5', '199'], ['sv', 'sv08.5', '156'], ['sv', 'sv10', '214'], ['me', 'me01', '161'], ['sv', 'sv06', '214'], ['sv', 'sv08.5', '166'], ['sv', 'sv04.5', '232']]
const N = CARDS.length, WAIT = 3400
const pic = ([a, b, c]: string[]) => `https://assets.tcgdex.net/fr/${a}/${b}/${c}/high.webp`
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
type Info = { name: string; price: Price }
const known = new Map<number, Info>()

/** Les cartes qu'on fait glisser du doigt : un paquet face cachée qui s'ouvre, puis une carte devant avec son prix du jour.
 *  Tout reste dans son cadre, quelle que soit la hauteur de l'écran. Styles dans src/gate.css. */
export function CardFlow() {
  const [at, setAt] = useState(0), [drag, setDrag] = useState(0), [open, setOpen] = useState(false), [auto, setAuto] = useState(true)
  const [, seen] = useState(0)
  const from = useRef<{ x: number; w: number } | null>(null), moved = useRef(false)
  const cur = ((at % N) + N) % N, info = known.get(cur)

  // Le paquet s'ouvre dès que la première carte est là, et au plus tard après une seconde et demie
  useEffect(() => {
    let live = true
    const go = () => { if (live) setOpen(true) }
    const img = new Image(); img.src = pic(CARDS[0]); img.decode().then(() => setTimeout(go, 350)).catch(() => {})
    const tm = window.setTimeout(go, 1500)
    return () => { live = false; window.clearTimeout(tm) }
  }, [])
  useEffect(() => {
    let live = true
    for (const i of [cur, (cur + 1) % N]) if (!known.has(i)) {
      const id = `${CARDS[i][1]}-${CARDS[i][2]}`
      Promise.all([pokeJson<{ name: string }>(`/cards/${id}`, 12), pokemonDetail(id)]).then(([d, p]) => { known.set(i, { name: d.name, price: p.price }); if (live) seen(n => n + 1) }).catch(() => {})
    }
    return () => { live = false }
  }, [cur])
  // Une carte après l'autre, jusqu'à ce qu'on touche
  useEffect(() => {
    if (!open || !auto || still()) return
    const tm = window.setInterval(() => { if (!document.hidden) setAt(a => a + 1) }, WAIT)
    return () => window.clearInterval(tm)
  }, [open, auto])

  const step = (d: number) => { setAuto(false); setAt(a => a + d) }
  const down = (e: PointerEvent<HTMLDivElement>) => { from.current = { x: e.clientX, w: e.currentTarget.clientWidth * .55 }; moved.current = false }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!from.current) return
    const dx = e.clientX - from.current.x
    if (!moved.current && Math.abs(dx) < 8) return
    if (!moved.current) { moved.current = true; setAuto(false); e.currentTarget.setPointerCapture(e.pointerId) }
    setDrag(Math.max(-1, Math.min(1, dx / from.current.w)))
  }
  const up = () => { from.current = null; if (Math.abs(drag) > .18) step(drag < 0 ? 1 : -1); setDrag(0) }
  const key = (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); step(d) } }

  return (
    <div className={'flow' + (open ? ' open' : '') + (drag ? ' drag' : '')} role="group" tabIndex={0} aria-label={tr('Des cartes et leur prix du jour')} onKeyDown={key}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { from.current = null; setDrag(0) }}>
      {CARDS.map((c, i) => {
        let d = (((i - at) % N) + N) % N
        if (d > N / 2) d -= N
        const x = open ? d + drag : 0, a = Math.abs(x)
        return (
          <div key={i} className="flow-c" onClick={() => { if (!moved.current && d) step(d) }}
            style={{ '--x': x, '--s': open ? 1 - Math.min(a, 2.5) * .13 : 1 - Math.abs(d) * .01, '--r': `${open ? x * 7 : d * 2.5}deg`, zIndex: 20 - Math.round(a * 4 + Math.abs(d)), opacity: !open || a < 1.5 ? 1 : Math.max(0, 2.5 - a) } as CSSProperties}>
            <div className="flow-in">
              <img src={pic(c)} alt={known.get(i)?.name ?? ''} draggable={false} loading={Math.abs(d) < 3 ? 'eager' : 'lazy'} />
              <span className="flow-back"><Logo size={56} /></span>
            </div>
          </div>
        )
      })}
      <p className="flow-cap" key={cur}>{open && info && <><span>{info.name}</span>{info.price.value != null && <b>{fmt(info.price.value, info.price.currency)}</b>}</>}</p>
    </div>
  )
}
