import { useId, useMemo, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { fmt } from '../lib/store'
import { pctTxt, posUrl, signed, type Position } from '../lib/portfolio'
import { CardFace } from './CardFace'
import { SealedPic } from './Marks'
import { CountUp } from './Brand'

/* La partie Investissement façon appli de bourse : grande courbe qu'on parcourt au doigt,
   couleur verte ou rouge selon la période, carte thermique, camembert, mini-courbes. */

type Pt = { d: string; v: number }
const money = (n: number) => signed(n, fmt)
const day = (d: string, long = false) => new Date(d + 'T12:00').toLocaleDateString('fr-FR', long ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short' })
const buzz = () => { try { navigator.vibrate?.(4) } catch { /* rien */ } }

/** Le haut de la page : la valeur, l'écart, la courbe. Au doigt, la valeur suit le point touché. */
export function TradeHero({ points, total, range, setRange, ranges, label, foot }: {
  points: Pt[]; total: number; range: string; setRange: (r: string) => void; ranges: [string, string][]; label: string; foot?: React.ReactNode
}) {
  const [hover, setHover] = useState<number | null>(null)
  const pts = points.length ? points : [{ d: new Date().toLocaleDateString('sv-SE'), v: total }]
  const first = pts[0].v
  const h = hover ?? pts.length - 1
  const shownV = hover == null ? total : pts[h].v
  const ch = shownV - first
  const pct = first ? (ch / first) * 100 : null
  const up = (hover == null ? total : pts[pts.length - 1].v) >= first
  const rangeLabel = ({ '7': 'sur 7 jours', '30': 'sur 1 mois', '90': 'sur 3 mois', '365': 'sur 1 an', all: 'depuis le début' } as Record<string, string>)[range] ?? ''
  return (
    <section className={'tr-hero ' + (up ? 'is-up' : 'is-down')}>
      <div className="tr-head">
        <span className="tr-label">{label}</span>
        <div className="tr-value">
          {hover == null ? <CountUp value={total} className="num" /> : <span className="num">{fmt(shownV)}</span>}
        </div>
        <p className={'tr-ch ' + (ch >= 0 ? 'up' : 'down')}>
          <span className="tr-arrow" aria-hidden>{ch >= 0 ? '▲' : '▼'}</span>
          <b>{money(ch)}</b>
          {pct != null && <b>({pctTxt(pct)})</b>}
          <span className="tr-when">{hover == null ? tr(rangeLabel) : day(pts[h].d, true)}</span>
        </p>
      </div>
      <Chart pts={pts} hover={hover} setHover={setHover} />
      <div className="tr-ranges" role="tablist">
        {ranges.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={range === k} className={range === k ? 'on' : ''} onClick={() => { setRange(k); buzz() }}>{l}</button>
        ))}
      </div>
      {foot}
    </section>
  )
}

function Chart({ pts, hover, setHover }: { pts: Pt[]; hover: number | null; setHover: (n: number | null) => void }) {
  const id = useId().replace(/:/g, '')
  const W = 800, H = 260, PT = 20, PB = 16
  const vals = pts.map(p => p.v)
  const min = Math.min(...vals), max = Math.max(...vals)
  const span = max - min || Math.max(1, max * .08)
  const lo = min - span * .12, hi = max + span * .12
  const xy = pts.map((p, i) => [pts.length === 1 ? W : (i * W) / (pts.length - 1), PT + (1 - (p.v - lo) / (hi - lo)) * (H - PT - PB)])
  if (pts.length === 1) xy.unshift([0, xy[0][1]])
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const area = `${line} L${W},${H} L0,${H} Z`
  const base = xy[0][1]
  const hi_ = hover == null ? null : xy[Math.min(xy.length - 1, pts.length === 1 ? 1 : hover)]
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * W
    const i = Math.max(0, Math.min(pts.length - 1, Math.round((x / W) * (pts.length - 1))))
    if (i !== hover) { setHover(i); if (e.pointerType !== 'mouse') buzz() }
  }
  const last = xy[xy.length - 1]
  return (
    <div className="tr-chart">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setHover(null)} onPointerUp={e => { if (e.pointerType !== 'mouse') setHover(null) }} onPointerCancel={() => setHover(null)}>
        <defs>
          <linearGradient id={'a' + id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--tr)" stopOpacity=".32" />
            <stop offset="1" stopColor="var(--tr)" stopOpacity="0" />
          </linearGradient>
          <filter id={'g' + id} x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="6" /></filter>
        </defs>
        <line x1="0" x2={W} y1={base} y2={base} className="tr-base" />
        <g className="tr-reveal">
          <path d={area} fill={`url(#a${id})`} />
          <path d={line} fill="none" stroke="var(--tr)" strokeWidth="7" opacity=".35" filter={`url(#g${id})`} vectorEffect="non-scaling-stroke" />
          <path d={line} fill="none" stroke="var(--tr)" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </g>
        {hi_ && <line x1={hi_[0]} x2={hi_[0]} y1="0" y2={H} className="tr-cross" vectorEffect="non-scaling-stroke" />}
      </svg>
      {/* Les points sont en HTML pour rester bien ronds même quand la courbe s'étire */}
      {hi_ ? <span className="tr-dot" style={{ left: (hi_[0] / W) * 100 + '%', top: (hi_[1] / H) * 100 + '%' }} />
        : <span className="tr-dot live" style={{ left: '100%', top: (last[1] / H) * 100 + '%' }} />}
    </div>
  )
}

/** Mini-courbe : moyenne 30 jours, 7 jours, hier, aujourd'hui. */
export function Spark({ vals, w = 64, h = 24 }: { vals: number[]; w?: number; h?: number }) {
  if (vals.length < 2) return <span className="spark none" style={{ width: w, height: h }} />
  const min = Math.min(...vals), max = Math.max(...vals), sp = max - min || 1
  const pts = vals.map((v, i) => `${((i / (vals.length - 1)) * (w - 4) + 2).toFixed(1)},${(h - 3 - ((v - min) / sp) * (h - 6)).toFixed(1)}`)
  const up = vals[vals.length - 1] >= vals[0]
  return (
    <svg className={'spark ' + (up ? 'up' : 'down')} width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <polyline points={pts.join(' ')} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={pts[pts.length - 1].split(',')[0]} cy={pts[pts.length - 1].split(',')[1]} r="2.4" fill="currentColor" />
    </svg>
  )
}

/** Les prix connus d'une position, du plus ancien au plus récent. */
export function posSpark(p: Position): number[] {
  const pr = p.owned?.price
  if (!pr) return []
  return [pr.avg30, pr.avg7, pr.avg1, pr.value].filter((v): v is number => v != null && v > 0)
}

/** Pastille de variation, verte ou rouge. */
export function Chg({ v, big = false }: { v: number | null; big?: boolean }) {
  if (v == null) return <span className="chg none">—</span>
  return <span className={'chg ' + (v >= 0 ? 'up' : 'down') + (big ? ' big' : '')}>{pctTxt(v)}</span>
}

function Pic({ p }: { p: Position }) {
  if (p.card) return <CardFace card={p.card} />
  return <SealedPic x={p.sealed!} size={44} label={p.sealed!.setName ?? ''} />
}

/** Carte thermique : chaque objet prend la place de sa valeur, vert s'il monte sur 30 jours, rouge s'il baisse. */
export function Heatmap({ list, total }: { list: Position[]; total: number }) {
  const top = [...list].filter(p => p.value > 0).sort((a, b) => b.value - a.value).slice(0, 24)
  if (top.length < 3) return null
  const rest = list.filter(p => !top.includes(p)).reduce((n, p) => n + p.value, 0)
  return (
    <section className="stack">
      <div className="sec-h"><h2>{tr('Carte thermique')}</h2><span className="muted small">{tr('taille = valeur, couleur = 30 jours')}</span></div>
      <div className="heat">
        {top.map(p => {
          const c = p.ch30 ?? 0
          const k = Math.min(1, Math.abs(c) / 25)
          const w = total ? p.value / total : 0
          const size = w >= .14 ? 'xl' : w >= .07 ? 'lg' : w >= .03 ? 'md' : 'sm'
          const style = { '--k': k.toFixed(2) } as CSSProperties
          return (
            <Link key={p.id} to={posUrl(p)} className={'heat-t ' + size + ' ' + (p.ch30 == null ? 'h-flat' : c >= 0 ? 'h-up' : 'h-down')} style={style}>
              <span className="heat-pic"><Pic p={p} /></span>
              <b className="ellipsis">{p.name}</b>
              <span className="heat-v">{p.ch30 == null ? fmt(p.value) : pctTxt(c)}</span>
            </Link>
          )
        })}
        {rest > 0 && <Link to="/investir/positions" className="heat-t md h-flat more"><b>{tr('Le reste')}</b><span className="heat-v">{fmt(rest)}</span></Link>}
      </div>
    </section>
  )
}

/** Camembert de la répartition (par jeu ou par type). */
export function Donut({ rows, total, title }: { rows: { label: string; v: number; color: string; to?: string }[]; total: number; title: string }) {
  const [on, setOn] = useState<number | null>(null)
  const list = useMemo(() => rows.filter(r => r.v > 0).sort((a, b) => b.v - a.v), [rows])
  const R = 54, C = 2 * Math.PI * R
  let acc = 0
  const cur = on != null ? list[on] : null
  return (
    <div className="donut-box">
      <div className="donut">
        <svg viewBox="0 0 140 140" aria-hidden>
          <circle cx="70" cy="70" r={R} fill="none" stroke="rgba(var(--ink), .06)" strokeWidth="18" />
          {list.map((r, i) => {
            const len = total ? (r.v / total) * C : 0
            const el = <circle key={r.label} cx="70" cy="70" r={R} fill="none" stroke={r.color} strokeWidth={on === i ? 24 : 18}
              strokeDasharray={`${Math.max(0, len - 2)} ${C}`} strokeDashoffset={-acc} transform="rotate(-90 70 70)"
              className="donut-seg" style={{ '--d': i * .08 + 's' } as CSSProperties} onPointerEnter={() => setOn(i)} onPointerLeave={() => setOn(null)} />
            acc += len
            return el
          })}
        </svg>
        <div className="donut-c">
          <b className="num">{cur ? Math.round((cur.v / total) * 100) + ' %' : fmt(total)}</b>
          <small>{cur ? cur.label : tr(title)}</small>
        </div>
      </div>
      <ul className="donut-legend">
        {list.map((r, i) => {
          const inner = <><i style={{ background: r.color }} /><span className="ellipsis">{r.label}</span><b className="num">{fmt(r.v)}</b><small>{total ? Math.round((r.v / total) * 100) : 0} %</small></>
          return <li key={r.label} className={on === i ? 'on' : ''} onPointerEnter={() => setOn(i)} onPointerLeave={() => setOn(null)}>{r.to ? <Link to={r.to}>{inner}</Link> : <span>{inner}</span>}</li>
        })}
      </ul>
    </div>
  )
}

/** Bandeau qui défile avec mes propres cartes et leur variation sur 30 jours. */
export function PosTicker({ list }: { list: Position[] }) {
  const items = list.filter(p => p.ch30 != null && p.card?.image).sort((a, b) => Math.abs(b.ch30!) - Math.abs(a.ch30!)).slice(0, 16)
  if (items.length < 3) return null
  const row = [...items, ...items]
  return (
    <div className="ticker">
      <span className="ticker-tag">{tr('Mes cartes, 30 j')}</span>
      <div className="ticker-track">
        <div className="ticker-in" style={{ animationDuration: items.length * 4 + 's' }}>
          {row.map((p, i) => (
            <Link key={i} to={posUrl(p)} className="tk" tabIndex={i < items.length ? 0 : -1} aria-hidden={i >= items.length || undefined}>
              <img src={p.card!.image} alt="" loading="lazy" />
              <b>{p.name}</b>
              <span>{fmt(p.unit)}</span>
              <em className={p.ch30! >= 0 ? 'up' : 'down'}>{pctTxt(p.ch30)}</em>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}

/** Une ligne façon liste d'actions : image, nom, mini-courbe, prix, variation. */
export function TradeRow({ p, right }: { p: Position; right?: React.ReactNode }) {
  return (
    <Link to={posUrl(p)} className="tr-row">
      <span className="pf-pic"><Pic p={p} /></span>
      <span className="tr-row-txt"><b className="ellipsis">{p.qty > 1 ? `${p.qty} × ` : ''}{p.name}</b><small className="ellipsis">{p.sub}</small></span>
      <Spark vals={posSpark(p)} />
      <span className="tr-row-r">{right ?? <><b className="num">{fmt(p.unit)}</b><Chg v={p.ch30} /></>}</span>
    </Link>
  )
}
