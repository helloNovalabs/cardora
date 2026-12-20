import { t as tr, loc } from '../lib/i18n'
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { fmt } from '../lib/store'

/** Carte qui bascule en 3D et brille comme une holo quand on la touche ou la survole. */
export function HoloCard({ src, alt, rare = true, className = '', style, face, backup }: { src: string; alt: string; /** Cherche une autre photo si celle-ci ne marche pas */ backup?: () => Promise<string>; rare?: boolean; className?: string; style?: CSSProperties; face?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(false)
  const [alt2, setAlt2] = useState({ of: '', src: '' })
  const move = (e: PointerEvent) => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))
    el.style.setProperty('--rx', `${(0.5 - y) * 22}deg`)
    el.style.setProperty('--ry', `${(x - 0.5) * 26}deg`)
    el.style.setProperty('--mx', `${x * 100}%`)
    el.style.setProperty('--my', `${y * 100}%`)
  }
  const reset = () => {
    setActive(false)
    const el = ref.current
    if (!el) return
    el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg')
  }
  return (
    <div className={'holo-wrap ' + className} style={style}>
      <div
        ref={ref}
        className={'holo' + (active ? ' on' : '') + (rare ? ' rare' : '')}
        onPointerEnter={() => setActive(true)}
        onPointerDown={e => { setActive(true); move(e) }}
        onPointerMove={move}
        onPointerLeave={reset}
        onPointerUp={e => { if (e.pointerType !== 'mouse') reset() }}
      >
        {face ?? <img src={alt2.of === src ? alt2.src : src} alt={alt} draggable={false} onError={() => { if (alt2.of !== src) backup?.().then(x => { if (x) setAlt2({ of: src, src: x }) }) }} />}
        <span className="holo-shine" />
        <span className="holo-glare" />
      </div>
    </div>
  )
}

/** Petite courbe : moyenne 30 j → 7 j → 1 j → aujourd'hui. */
export function PriceChart({ points, currency, mark }: { points: { label: string; v: number | null | undefined }[]; currency: 'EUR' | 'USD'; mark?: { v: number; label: string } }) {
  const [hover, setHover] = useState<number | null>(null)
  const pts = points.filter(p => p.v != null) as { label: string; v: number }[]
  if (pts.length < 2) return null
  const W = 320, H = 132, P = 32, TOP = 30, BOT = 22
  const vals = pts.map(p => p.v).concat(mark ? [mark.v] : [])
  const min = Math.min(...vals), max = Math.max(...vals)
  const span = max - min || max * 0.1 || 1
  const Y = (v: number) => H - BOT - ((v - min) / span) * (H - TOP - BOT)
  const xy = pts.map((p, i) => [P + (i * (W - P * 2)) / (pts.length - 1), Y(p.v)])
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const area = `${line} L${xy[xy.length - 1][0]},${H - BOT + 4} L${xy[0][0]},${H - BOT + 4} Z`
  const up = pts[pts.length - 1].v >= pts[0].v
  const c = up ? 'var(--up)' : 'var(--down)'
  const h = hover ?? pts.length - 1
  const last = pts[pts.length - 1].v
  const diff = h === pts.length - 1 ? null : ((last - pts[h].v) / pts[h].v) * 100
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * W
    let best = 0
    xy.forEach(([px], i) => { if (Math.abs(px - x) < Math.abs(xy[best][0] - x)) best = i })
    setHover(best)
  }
  return (
    <div className="pchart">
      <div className="pchart-tip" aria-live="polite">
        <b>{fmt(pts[h].v, currency)}</b><span>{pts[h].label}</span>
        {diff != null && Number.isFinite(diff) && <em className={diff >= 0 ? 'up' : 'down'}>{diff >= 0 ? '+' : '−'}{Math.abs(diff).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} % {tr('jusqu’à aujourd’hui')}</em>}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={`${tr('Évolution du prix')} : ${pts.map(p => `${p.label} ${fmt(p.v, currency)}`).join(', ')}`}
        onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={c} stopOpacity=".28" />
            <stop offset="1" stopColor={c} stopOpacity="0" />
          </linearGradient>
        </defs>
        {mark && (
          <g className="pchart-ref">
            <line x1={8} x2={W - 8} y1={Y(mark.v)} y2={Y(mark.v)} />
            <text x={W - 8} y={Y(mark.v) - 5} textAnchor="end">{mark.label} {fmt(mark.v, currency)}</text>
          </g>
        )}
        <path d={area} fill="url(#cg)" />
        <path d={line} fill="none" stroke={c} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="chart-line" />
        <line x1={xy[h][0]} x2={xy[h][0]} y1={TOP - 14} y2={H - BOT + 4} className="vcursor" />
        {xy.map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r={i === h ? 6 : 3.5} fill={i === h ? c : 'var(--card)'} stroke={c} strokeWidth="2" style={{ transition: 'r .15s' }} />
            <text x={x} y={H - 5} textAnchor="middle" className={'chart-l' + (i === h ? ' on' : '')}>{pts[i].label}</text>
          </g>
        ))}
      </svg>
    </div>
  )
}

/** Anneau de progression. Sans couleur donnée, il prend le reflet holo de Cardora. */
export function Ring({ pct, size = 54, stroke = 6, color, children }: { pct: number; size?: number; stroke?: number; color?: string; children?: React.ReactNode }) {
  const id = useId().replace(/:/g, '')
  const r = (size - stroke) / 2, C = 2 * Math.PI * r
  const [p, setP] = useState(0)
  useEffect(() => { const t = requestAnimationFrame(() => setP(Math.min(100, pct))); return () => cancelAnimationFrame(t) }, [pct])
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <defs>
          <linearGradient id={`r${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FF3D6E" /><stop offset=".33" stopColor="#FFD23D" /><stop offset=".66" stopColor="#3DFF9C" /><stop offset="1" stopColor="#3DC8FF" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(var(--ink), .1)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color ?? `url(#r${id})`} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - p / 100)} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: 'stroke-dashoffset 1s cubic-bezier(.2,.8,.2,1)' }} />
      </svg>
      <span>{children ?? `${Math.round(pct)}%`}</span>
    </div>
  )
}

/** Donut : part de chaque jeu dans la valeur de la collection. */
export function Donut({ parts, size = 132, children }: { parts: { label: string; value: number; color: string }[]; size?: number; children?: React.ReactNode }) {
  const total = parts.reduce((n, p) => n + p.value, 0)
  if (!total) return null
  const r = size / 2 - 12, C = 2 * Math.PI * r
  let acc = 0
  return (
    <div className="donut-wrap" style={{ width: size, height: size }}>
    <svg width={size} height={size} className="donut" role="img" aria-label={parts.map(p => `${p.label} ${Math.round((p.value / total) * 100)} %`).join(', ')}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(var(--ink), .08)" strokeWidth="14" />
      {parts.map(p => {
        const len = (p.value / total) * C
        const el = (
          <circle key={p.label} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.color} strokeWidth="14" strokeLinecap="round"
            strokeDasharray={`${Math.max(0, len - 16)} ${C}`} strokeDashoffset={-acc} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        )
        acc += len
        return el
      })}
    </svg>
    {children && <div className="donut-c">{children}</div>}
    </div>
  )
}

/** Pluie de confettis (quand un classeur est complet). */
export function Confetti() {
  const colors = ['#FFFFFF', '#3DC8FF', '#FF3D6E', '#FFD23D', '#3DFF9C', '#A23DFF']
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: 60 }, (_, i) => (
        <i key={i} style={{ left: `${(i * 37) % 100}%`, background: colors[i % colors.length], animationDelay: `${(i % 12) * 0.08}s`, transform: `rotate(${i * 29}deg)` }} />
      ))}
    </div>
  )
}

/** Sélecteur avec un fond qui glisse sous l'option choisie. */
export function Seg<T extends string>({ value, onChange, options, full = false }: { value: T; onChange: (v: T) => void; options: [T, string][]; full?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [ind, setInd] = useState({ left: 4, width: 0 })
  useLayoutEffect(() => {
    const box = ref.current
    if (!box) return
    const place = () => {
      const el = box.querySelector<HTMLButtonElement>(`[data-v="${value}"]`)
      if (el) setInd({ left: el.offsetLeft, width: el.offsetWidth })
    }
    place()
    // La page peut s'afficher après coup (chargement, police) : on recale le fond quand la taille change
    const ro = new ResizeObserver(place)
    ro.observe(box)
    return () => ro.disconnect()
  }, [value, options.map(o => o[1]).join()])
  return (
    <div className={'seg' + (full ? ' full' : '')} ref={ref} role="tablist">
      <span className="ind" style={ind} />
      {options.map(([k, l]) => (
        <button key={k} data-v={k} role="tab" aria-selected={value === k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{l}</button>
      ))}
    </div>
  )
}


/** Courbe de la valeur jour après jour. On touche ou survole la courbe pour lire un jour précis. */
export function ValueChart({ points, currency = 'EUR', label = 'Valeur de la collection' }: { points: { d: string; v: number }[]; currency?: 'EUR' | 'USD'; label?: string }) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 640, H = 190, PX = 8, PT = 18, PB = 26
  const vals = points.map(p => p.v)
  const min = Math.min(...vals), max = Math.max(...vals)
  const span = max - min || Math.max(1, max * 0.1)
  const lo = min - span * 0.15, hi = max + span * 0.15
  const xy = points.map((p, i) => [
    points.length === 1 ? W / 2 : PX + (i * (W - PX * 2)) / (points.length - 1),
    PT + (1 - (p.v - lo) / (hi - lo)) * (H - PT - PB),
  ])
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const area = `${line} L${xy[xy.length - 1][0]},${H - PB} L${xy[0][0]},${H - PB} Z`
  const long = points.length > 1 && Date.parse(points[points.length - 1].d) - Date.parse(points[0].d) > 300 * 864e5
  const day = (d: string) => new Date(d + 'T12:00').toLocaleDateString(loc(), long ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' })
  const h = hover ?? points.length - 1
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * W
    let best = 0
    xy.forEach(([px], i) => { if (Math.abs(px - x) < Math.abs(xy[best][0] - x)) best = i })
    setHover(best)
  }
  return (
    <div className="vchart">
      <div className="vchart-tip" style={{ left: `${Math.min(90, Math.max(10, (xy[h][0] / W) * 100))}%` }}>
        <b>{fmt(points[h].v, currency)}</b><span>{day(points[h].d)}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label} : ${day(points[0].d)} ${fmt(points[0].v, currency)}, ${day(points[points.length - 1].d)} ${fmt(points[points.length - 1].v, currency)}`}
        onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="varea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="rgb(var(--ink))" stopOpacity=".14" /><stop offset="1" stopColor="rgb(var(--ink))" stopOpacity="0" /></linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map(k => <line key={k} x1="0" x2={W} y1={PT + k * (H - PT - PB)} y2={PT + k * (H - PT - PB)} className="vgrid" />)}
        {points.length > 1 && <path d={area} fill="url(#varea)" />}
        {points.length > 1 && <path d={line} fill="none" stroke="rgb(var(--ink))" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="chart-line" />}
        <line x1={xy[h][0]} x2={xy[h][0]} y1={PT - 6} y2={H - PB} className="vcursor" />
        <circle cx={xy[h][0]} cy={xy[h][1]} r="6" fill="var(--card)" stroke="rgb(var(--ink))" strokeWidth="3" />
        <text x={PX} y={H - 6} className="chart-l" textAnchor="start">{day(points[0].d)}</text>
        {points.length > 1 && <text x={W - PX} y={H - 6} className="chart-l" textAnchor="end">{day(points[points.length - 1].d)}</text>}
      </svg>
    </div>
  )
}
