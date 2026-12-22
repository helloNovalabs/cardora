import { useMemo, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { fmt } from '../lib/store'
import { pctTxt, posUrl, type Position } from '../lib/portfolio'
import { CardFace } from './CardFace'
import { SealedPic } from './Marks'
import { GameMark } from './Logos'

/* Mini-courbes, variations et camembert, partagés par l'accueil et les statistiques. */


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

/** Camembert de la répartition (par jeu ou par type). */
export function Donut({ rows, total, title }: { rows: { label: string; v: number; color: string; to?: string; game?: string }[]; total: number; title: string }) {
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
          <small>{cur ? (cur.game ? <GameMark game={cur.game} size="xs" /> : cur.label) : tr(title)}</small>
        </div>
      </div>
      <ul className="donut-legend">
        {list.map((r, i) => {
          const inner = <><i style={{ background: r.color }} /><span className="ellipsis">{r.game ? <GameMark game={r.game} name={r.label} /> : r.label}</span><b className="num">{fmt(r.v)}</b><small>{total ? Math.round((r.v / total) * 100) : 0} %</small></>
          return <li key={r.label} className={on === i ? 'on' : ''} onPointerEnter={() => setOn(i)} onPointerLeave={() => setOn(null)}>{r.to ? <Link to={r.to}>{inner}</Link> : <span>{inner}</span>}</li>
        })}
      </ul>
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
