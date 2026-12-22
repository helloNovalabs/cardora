import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { t as tr } from '../lib/i18n'
import { STARS, loadStarPrice, starPic, starPrice } from '../lib/stars'
import { Logo } from './Brand'
import '../gate.css'

const N = STARS.length, WAIT = 3400
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Le bord déchiré du booster (en % du sachet), pareil des deux côtés pour qu'on puisse le déchirer dans les deux sens */
const HALF = [[0, 12.2], [5, 11.5], [9, 12.5], [15, 11.7], [20, 12.8], [27, 11.4], [32, 12.3], [38, 11.6], [44, 12.6], [50, 11.8]]
const EDGE = [...HALF, ...HALF.slice(0, -1).reverse().map(([x, y]) => [100 - x, y])]
const poly = (l: number[][]) => `polygon(${l.map(([x, y]) => `${x}% ${y}%`).join(',')})`
const BODY = poly([...EDGE, [100, 100], [0, 100]]), STRIP = poly([[0, 0], [100, 0], ...[...EDGE].reverse()])

/** scellé, puis déchiré (les cartes sortent), puis ouvert (elles s'écartent et on les fait glisser) */
type Phase = 'sealed' | 'torn' | 'open'

/** Un booster qu'on déchire du doigt ; personne n'y touche : il s'ouvre tout seul, vite. Il en sort une carte par jeu,
 *  avec son prix du jour. Tout reste dans son cadre, quelle que soit la hauteur de l'écran. Styles dans src/gate.css. */
export function CardFlow() {
  const [at, setAt] = useState(0), [drag, setDrag] = useState(0), [auto, setAuto] = useState(true)
  const [phase, setPhase] = useState<Phase>(() => (still() ? 'open' : 'sealed'))
  const [, seen] = useState(0)
  const pack = useRef<HTMLDivElement>(null), tear = useRef(0), raf = useRef(0), touched = useRef(false)
  const from = useRef<{ x: number; w: number } | null>(null), moved = useRef(false)
  const cur = ((at % N) + N) % N, star = STARS[cur], price = starPrice(star), open = phase === 'open'

  /** Où en est la déchirure, de 0 à 1 ; négatif : de droite à gauche */
  const setTear = (p: number) => {
    tear.current = Math.max(-1, Math.min(1, p))
    pack.current?.style.setProperty('--p', String(Math.abs(tear.current)))
    if (p) pack.current?.style.setProperty('--dir', p < 0 ? '-1' : '1')
  }
  const rip = useCallback((to = 1, ms = 420) => {
    cancelAnimationFrame(raf.current)
    const a = tear.current, t0 = performance.now(), len = Math.max(80, ms * Math.abs(to - a))
    const tick = (t: number) => {
      const k = Math.max(0, Math.min(1, (t - t0) / len))
      setTear(a + (to - a) * (k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2))
      if (k < 1) raf.current = requestAnimationFrame(tick)
      else if (to) { setPhase('torn'); try { navigator.vibrate?.(12) } catch { /* rien */ } }
    }
    raf.current = requestAnimationFrame(tick)
  }, [])

  // Le booster s'ouvre tout seul dès que la première carte est là, sauf si un doigt s'en occupe
  useEffect(() => {
    if (still()) return
    let live = true
    const t0 = performance.now(), go = () => { if (live && !touched.current) { touched.current = true; rip() } }
    const img = new Image(); img.src = starPic(STARS[0])
    const soon = window.setTimeout(go, 2600)
    img.decode().then(() => window.setTimeout(go, Math.max(0, 1000 - (performance.now() - t0)))).catch(() => {})
    return () => { live = false; window.clearTimeout(soon); cancelAnimationFrame(raf.current) }
  }, [rip])
  useEffect(() => {
    if (phase !== 'torn') return
    const tm = window.setTimeout(() => setPhase('open'), 480)
    return () => window.clearTimeout(tm)
  }, [phase])
  // Les prix, une fois l'ouverture finie : le téléphone ne fait pas deux choses à la fois
  useEffect(() => {
    if (!open) return
    let live = true
    for (const i of [cur, (cur + 1) % N]) if (!starPrice(STARS[i])) loadStarPrice(STARS[i]).then(() => { if (live) seen(n => n + 1) })
    return () => { live = false }
  }, [cur, open])
  // Une carte après l'autre, jusqu'à ce qu'on touche
  useEffect(() => {
    if (!open || !auto || still()) return
    const tm = window.setInterval(() => { if (!document.hidden) setAt(a => a + 1) }, WAIT)
    return () => window.clearInterval(tm)
  }, [open, auto])

  const step = (d: number) => { setAuto(false); setAt(a => a + d) }
  const down = (e: PointerEvent<HTMLDivElement>) => {
    from.current = { x: e.clientX, w: e.currentTarget.clientWidth * .55 }; moved.current = false
    if (phase === 'sealed') { touched.current = true; cancelAnimationFrame(raf.current) }
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!from.current) return
    const dx = e.clientX - from.current.x
    if (!moved.current && Math.abs(dx) < 8) return
    if (!moved.current) { moved.current = true; if (open) setAuto(false); e.currentTarget.setPointerCapture(e.pointerId) }
    if (phase === 'sealed') setTear(dx / from.current.w)
    else if (open) setDrag(Math.max(-1, Math.min(1, dx / from.current.w)))
  }
  const up = () => {
    if (!from.current) return
    from.current = null
    // Un simple toucher ou un petit geste suffit : la déchirure finit toute seule
    if (phase === 'sealed') { const p = tear.current; rip(p < 0 ? -1 : 1, 380); return }
    if (Math.abs(drag) > .18) step(drag < 0 ? 1 : -1)
    setDrag(0)
  }
  const key = (e: KeyboardEvent) => {
    if (phase === 'sealed' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); touched.current = true; rip(); return }
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (d && open) { e.preventDefault(); step(d) }
  }

  return (
    <div className={`flow ${phase}` + (drag ? ' drag' : '')} role="group" tabIndex={0} aria-label={tr('Des cartes et leur prix du jour')} onKeyDown={key}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {STARS.map((s, i) => {
        let d = (((i - at) % N) + N) % N
        if (d > N / 2) d -= N
        const x = open ? d + drag : 0, a = Math.abs(x)
        return (
          <div key={s.id} className={'flow-c' + (d ? '' : ' on')} onClick={() => { if (open && !moved.current && d) step(d) }}
            style={{ '--x': x, '--s': open ? 1 - Math.min(a, 2.5) * .13 : 1, '--r': `${x * 7}deg`, zIndex: 20 - Math.round(a * 4 + Math.abs(d)), opacity: !open || a < 1.5 ? 1 : Math.max(0, 2.5 - a) } as CSSProperties}>
            <img src={starPic(s)} alt={d ? '' : s.name} draggable={false} fetchPriority={i ? 'low' : 'high'} />
            {!d && <i className="flow-shine" aria-hidden />}
          </div>
        )
      })}
      {!open && (
        <div className="pack" ref={pack} aria-hidden>
          <div className="pk-body" style={{ clipPath: BODY }}><Logo size={64} /><b>Cardora</b></div>
          <div className="pk-flip">
            <div className="pk-rest"><i style={{ clipPath: STRIP }} /></div>
            <div className="pk-off"><div><i style={{ clipPath: STRIP }} /></div></div>
          </div>
        </div>
      )}
      <p className="flow-cap" key={open ? cur : 'x'}>{open && <><span>{star.name}, {star.from}</span>{price && <b>{price}</b>}</>}</p>
    </div>
  )
}
