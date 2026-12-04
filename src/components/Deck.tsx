import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { t as tr } from '../lib/i18n'

export type DeckCard = { key: string; face: ReactNode; to?: string; label?: string; sub?: string }

const reduce = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
const buzz = (ms = 8) => { try { navigator.vibrate?.(ms) } catch { /* rien */ } }

type Orient = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> }

/**
 * Le paquet : les cartes empilées en 3D.
 * On attrape celle du dessus et on la lance (souris ou doigt) : elle part en tournant et repasse dessous.
 * Elle brille comme une holo sous le doigt. Au téléphone, le paquet suit l'inclinaison de l'appareil.
 * Un simple toucher ouvre la carte.
 */
export function Deck({ cards, className = '' }: { cards: DeckCard[]; className?: string }) {
  const [order, setOrder] = useState(() => cards.map((_, i) => i))
  const [fly, setFly] = useState<{ dx: number; dy: number; r: number } | null>(null)
  const [tilt, setTilt] = useState<'off' | 'ask' | 'on'>('off')
  const box = useRef<HTMLDivElement>(null)
  const top = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; t: number; id: number; moved: boolean } | null>(null)
  const nav = useNavigate()

  useEffect(() => { setOrder(cards.map((_, i) => i)) }, [cards.length])

  // Inclinaison du téléphone : l'iPhone demande la permission, Android non
  useEffect(() => {
    if (reduce() || typeof DeviceOrientationEvent === 'undefined' || !matchMedia('(pointer: coarse)').matches) return
    const O = DeviceOrientationEvent as Orient
    if (typeof O.requestPermission === 'function') setTilt('ask')
    else return listen()
  }, [])
  function listen() {
    const onO = (e: DeviceOrientationEvent) => {
      const el = box.current
      if (!el || e.beta == null || e.gamma == null) return
      const ry = Math.max(-18, Math.min(18, e.gamma * .6))
      const rx = Math.max(-14, Math.min(14, (e.beta - 45) * -.4))
      el.style.setProperty('--gx', ry.toFixed(2) + 'deg')
      el.style.setProperty('--gy', rx.toFixed(2) + 'deg')
      el.style.setProperty('--sx', (50 + ry * 2.4).toFixed(1) + '%')
      el.style.setProperty('--sy', (50 - rx * 2.8).toFixed(1) + '%')
    }
    window.addEventListener('deviceorientation', onO)
    setTilt('on')
    return () => window.removeEventListener('deviceorientation', onO)
  }
  async function askTilt() {
    try { const r = await (DeviceOrientationEvent as Orient).requestPermission?.(); if (r === 'granted') { listen(); buzz(12) } else setTilt('off') } catch { setTilt('off') }
  }

  function setVars(dx: number, dy: number, px: number, py: number) {
    const el = top.current
    if (!el) return
    el.style.setProperty('--dx', dx + 'px')
    el.style.setProperty('--dy', dy + 'px')
    el.style.setProperty('--dr', (dx * .06).toFixed(2) + 'deg')
    el.style.setProperty('--mx', px.toFixed(1) + '%')
    el.style.setProperty('--my', py.toFixed(1) + '%')
    el.style.setProperty('--rx', ((50 - py) * .22).toFixed(2) + 'deg')
    el.style.setProperty('--ry', ((px - 50) * .26).toFixed(2) + 'deg')
  }
  function local(e: React.PointerEvent) {
    const r = top.current!.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100]
  }

  function down(e: React.PointerEvent) {
    if (fly || !top.current) return
    top.current.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, moved: false }
    top.current.classList.add('grab')
    const [px, py] = local(e)
    setVars(0, 0, px, py)
  }
  function move(e: React.PointerEvent) {
    const el = top.current
    if (!el) return
    const [px, py] = local(e)
    const d = drag.current
    if (!d) {
      // Survol à la souris : la carte penche et brille, sans bouger
      if (e.pointerType === 'mouse') { el.classList.add('hov'); setVars(0, 0, Math.max(0, Math.min(100, px)), Math.max(0, Math.min(100, py))) }
      return
    }
    const dx = e.clientX - d.x, dy = e.clientY - d.y
    if (Math.hypot(dx, dy) > 6) d.moved = true
    setVars(dx, dy, Math.max(0, Math.min(100, px)), Math.max(0, Math.min(100, py)))
  }
  function up(e: React.PointerEvent) {
    const d = drag.current, el = top.current
    drag.current = null
    if (!d || !el) return
    el.classList.remove('grab')
    const dx = e.clientX - d.x, dy = e.clientY - d.y
    const dt = Math.max(1, performance.now() - d.t)
    const speed = Math.hypot(dx, dy) / dt
    if (!d.moved) {
      const c = cards[order[0]]
      if (c?.to) nav(c.to)
      setVars(0, 0, 50, 50)
      return
    }
    if (Math.abs(dx) > 90 || speed > .55) {
      // Lancée : elle part dans la direction du geste puis revient sous le paquet
      const k = 520 / Math.max(1, Math.hypot(dx, dy))
      buzz(14)
      setFly({ dx: dx * k, dy: dy * k * .6, r: dx > 0 ? 28 : -28 })
      window.setTimeout(() => {
        setOrder(o => [...o.slice(1), o[0]])
        setFly(null)
        setVars(0, 0, 50, 50)
      }, 380)
    } else {
      setVars(0, 0, 50, 50)
    }
  }
  function leave() { if (!drag.current && top.current) { top.current.classList.remove('hov'); setVars(0, 0, 50, 50) } }

  function next(dir: 1 | -1) {
    if (fly) return
    buzz(8)
    if (dir === 1) {
      setFly({ dx: 460, dy: -40, r: 28 })
      window.setTimeout(() => { setOrder(o => [...o.slice(1), o[0]]); setFly(null) }, 380)
    } else setOrder(o => [o[o.length - 1], ...o.slice(0, -1)])
  }

  if (!cards.length) return null
  const shown = order.slice(0, Math.min(4, order.length))
  const cur = cards[order[0]]
  return (
    <div className={'deck ' + className} ref={box}>
      <div className="deck-stage">
        {[...shown].reverse().map(idx => {
          const pos = order.indexOf(idx)
          const c = cards[idx]
          const isTop = pos === 0
          const style = { '--i': pos, zIndex: 10 - pos, ...(isTop && fly ? { '--fx': fly.dx + 'px', '--fy': fly.dy + 'px', '--fr': fly.r + 'deg' } : {}) } as CSSProperties
          return (
            <div
              key={c.key}
              ref={isTop ? top : undefined}
              className={'deck-card' + (isTop ? ' top' : '') + (isTop && fly ? ' fly' : '')}
              style={style}
              {...(isTop ? { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up, onPointerLeave: leave } : {})}
              role={isTop ? 'button' : undefined}
              tabIndex={isTop ? 0 : -1}
              aria-label={isTop ? c.label : undefined}
              onKeyDown={isTop ? e => { if (e.key === 'Enter' && c.to) nav(c.to); if (e.key === 'ArrowRight') next(1); if (e.key === 'ArrowLeft') next(-1) } : undefined}
            >
              <div className="deck-face">{c.face}</div>
              <span className="deck-shine" />
              <span className="deck-glare" />
            </div>
          )
        })}
      </div>
      <div className="deck-cap">
        <button type="button" className="deck-nav" onClick={() => next(-1)} aria-label={tr('Carte précédente')}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg></button>
        <div className="deck-txt">
          {cur?.label && <b className="ellipsis">{cur.label}</b>}
          {cur?.sub && <small>{cur.sub}</small>}
        </div>
        <button type="button" className="deck-nav" onClick={() => next(1)} aria-label={tr('Carte suivante')}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6" /></svg></button>
      </div>
      <p className="deck-hint">
        {tilt === 'ask'
          ? <button type="button" onClick={askTilt}>{tr('Penche ton téléphone pour faire briller les cartes')}</button>
          : tr(tilt === 'on' ? 'Penche ton téléphone, lance une carte du doigt' : 'Attrape la carte du dessus et lance-la')}
      </p>
    </div>
  )
}
