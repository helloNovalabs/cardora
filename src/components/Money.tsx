import { useRights } from '../lib/plus'
import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { t as tr, loc } from '../lib/i18n'
import { gameColor, gameName } from '../lib/games'
import { dayInput, fmt, fromDayInput, getState, saveSealed, setBought, setBuy } from '../lib/store'
import { pctTxt, posUrl, signed, type Position } from '../lib/portfolio'
import { toast } from '../lib/toast'
import { CardFace } from './CardFace'
import { GradeTag, SealedPic } from './Marks'
import { Sheet } from './Sheet'
import { CountUp } from './CountUp'

/* Les briques d'Investissement : la valeur et sa courbe, la barre « payé + gagné »,
   les plus grosses cartes, la tuile d'un objet, les pastilles. Styles dans src/money.css. */

export const money = (n: number) => signed(n, fmt)
export const tone = (n: number | null | undefined) => (n == null || Math.abs(n) < .005 ? '' : n >= 0 ? 'up' : 'down')
const dayTxt = (d: string) => new Date(d + 'T12:00').toLocaleDateString(loc(), { day: 'numeric', month: 'long', year: 'numeric' })
const dayShort = (d: string) => new Date(d + 'T12:00').toLocaleDateString(loc(), { day: 'numeric', month: 'short' })

/** Pastille pleine, verte ou rouge. */
export function Pill({ v, children }: { v: number | null; children?: ReactNode }) {
  if (v == null || (!children && Math.abs(v) < .05)) return null
  return <span className={'iv-pill ' + tone(v)}>{children ?? pctTxt(v)}</span>
}

/** Une rangée de boutons ronds dont un seul est choisi. */
export function Pills<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: [T, ReactNode, number?][]; label: string }) {
  return (
    <div className="iv-pills" role="group" aria-label={label}>
      {options.map(([k, l, n]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}>{l}{n != null && <small>{n}</small>}</button>)}
    </div>
  )
}

/** L'image d'un objet : la carte, ou la photo du produit scellé. */
export function PosPic({ p, size = 120 }: { p: Position; size?: number }) {
  return p.card ? <CardFace card={p.card} /> : <SealedPic x={p.sealed!} size={size} label={p.sealed!.setName ?? gameName(p.game)} />
}
export interface Day { d: string; v: number; paid: number }
export interface Range { k: string; label: string; ch: number | null; pct: number | null }

/** Le haut du Portefeuille : la valeur, le gain de la période, et la courbe où l'on glisse le doigt. */
export function Hero({ total, days, ranges, range, setRange, noBuy }: { total: number; days: Day[]; ranges: Range[]; range: string; setRange: (k: string) => void; noBuy?: boolean }) {
  // Rien n'a bougé : pas de rangée de « +0,00 € »
  const still = ranges.every(r => Math.abs(r.ch ?? 0) < .005)
  const [at, setAt] = useState<number | null>(null)
  const cur = ranges.find(r => r.k === range)
  const on = at != null && days[at] ? days[at] : null
  useEffect(() => setAt(null), [range])
  return (
    <section className="iv-hero">
      <h1>{tr('Mon portefeuille')}</h1>
      <b className="iv-total">{on ? fmt(on.v) : <CountUp value={total} />}</b>
      {on ? <p className="iv-hero-sub">{dayTxt(on.d)}{on.paid > 0 && <>, {tr('{p} payés', { p: fmt(on.paid) })}</>}</p>
        : still ? days.length < 2 && !noBuy && <p className="iv-hero-sub">{tr('La courbe se remplit chaque jour où tu ouvres l’appli.')}</p>
        : cur?.ch != null && Math.abs(cur.ch) >= .005 ? <p className="iv-hero-sub"><Badge v={cur.pct ?? cur.ch}>{cur.pct != null ? pctTxt(cur.pct) : money(cur.ch)}</Badge> {cur.pct != null && <span className={'iv-hero-ch ' + tone(cur.ch)}>{money(cur.ch)}</span>} {tr(cur.label)}</p>
        : null}
      {noBuy && !on && <Link to="/investir/positions?voir=sans" className="btn primary iv-add-paid">{tr('Ajoute tes prix d’achat')}</Link>}
      {days.length > 1 && <Curve days={days} at={at} setAt={setAt} dir={still ? null : cur?.ch ?? null} />}
      {!still && (
        <div className="iv-ranges" role="group" aria-label={tr('Période')}>
          {ranges.map(r => <button key={r.k} type="button" aria-pressed={range === r.k} onClick={() => setRange(r.k)}>{RANGE_SHORT[r.k] ? tr(RANGE_SHORT[r.k]) : r.k}</button>)}
        </div>
      )}
    </section>
  )
}
const RANGE_SHORT: Record<string, string> = { '7': '1 semaine', '30': '1 mois', '90': '3 mois', '365': '1 an', all: 'Tout' }

/** Une variation sur fond plein, vert ou rouge, comme dans une appli de bourse. Gris quand rien ne bouge. */
export function Badge({ v, children }: { v: number | null; children?: ReactNode }) {
  return <span className={'iv-badge ' + (v == null || Math.abs(v) < .05 ? 'flat' : tone(v))}>{children ?? (v == null ? '—' : pctTxt(v))}</span>
}

function Curve({ days, at, setAt, dir }: { days: Day[]; at: number | null; setAt: (n: number | null) => void; dir: number | null }) {
  const id = useId().replace(/:/g, '')
  const W = 1000, H = 300, P = 16
  const showPaid = days.some(d => d.paid > 0)
  const all = days.flatMap(d => (showPaid ? [d.v, d.paid] : [d.v]))
  const lo = Math.min(...all), hi = Math.max(...all), span = hi - lo || Math.max(1, hi * .1)
  const X = (i: number) => (i * W) / (days.length - 1), Y = (v: number) => P + (1 - (v - lo) / span) * (H - 2 * P)
  const line = days.map((d, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(d.v).toFixed(1)}`).join('')
  const paid = days.map((d, i) => (i ? `H${X(i).toFixed(1)}V${Y(d.paid).toFixed(1)}` : `M0,${Y(d.paid).toFixed(1)}`)).join('')
  const n = days.length - 1, i = Math.min(at ?? n, n)
  const pick = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    setAt(Math.max(0, Math.min(n, Math.round(((e.clientX - r.left) / r.width) * n))))
  }
  const key = (e: React.KeyboardEvent) => {
    const to = e.key === 'ArrowLeft' ? i - 1 : e.key === 'ArrowRight' ? i + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? n : null
    if (to != null) { e.preventDefault(); setAt(Math.max(0, Math.min(n, to))) }
  }
  const marks = hi > lo ? [hi, (hi + lo) / 2, lo] : [hi]
  return (
    <div className={'iv-curve ' + tone(dir)}>
      <div className="iv-plot" tabIndex={0} role="slider" aria-label={tr('Valeur jour par jour')} aria-valuemin={0} aria-valuemax={n} aria-valuenow={i} aria-valuetext={`${dayTxt(days[i].d)}, ${fmt(days[i].v)}`}
        onKeyDown={key} onBlur={() => setAt(null)} onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setAt(null)} onPointerCancel={() => setAt(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden>
          <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity=".16" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
          {marks.map(v => <line key={v} x1="0" x2={W} y1={Y(v)} y2={Y(v)} className="iv-grid-l" vectorEffect="non-scaling-stroke" />)}
          <path d={`${line}L${W},${H}L0,${H}Z`} fill={`url(#${id})`} />
          {showPaid && <path d={paid} className="iv-line paid" vectorEffect="non-scaling-stroke" />}
          <path d={line} className="iv-line" vectorEffect="non-scaling-stroke" />
          {at != null && <line x1={X(i)} x2={X(i)} y1="0" y2={H} className="iv-cross" vectorEffect="non-scaling-stroke" />}
        </svg>
        <i className="iv-dot" style={{ left: `${(X(i) / W) * 100}%`, top: `${(Y(days[i].v) / H) * 100}%` }} />
      </div>
      <div className="iv-scale" aria-hidden>{marks.map(v => <span key={v} style={{ top: `${(Y(v) / H) * 100}%` }}>{fmt(Math.round(v))}</span>)}</div>
      <div className="iv-axis"><span>{dayShort(days[0].d)}</span>{showPaid && <span className="iv-key"><i />{tr('Valeur')}<i className="paid" />{tr('Ce que tu as payé')}</span>}<span>{tr('Aujourd’hui')}</span></div>
    </div>
  )
}

export interface Split { value: number; cost: number; worth: number; missing: number }
/** Un seul total, et de quoi il est fait : payé + gagné + objets sans prix d'achat. */
export const splitOf = (list: Position[]): Split => {
  const known = list.filter(p => p.cost != null)
  return { value: list.reduce((n, p) => n + p.value, 0), cost: known.reduce((n, p) => n + p.cost!, 0), worth: known.reduce((n, p) => n + p.value, 0), missing: list.length - known.length }
}

/** La barre « payé + gagné » : tout ce qui est écrit s'additionne pour donner la valeur affichée. */
export function Origin({ s, title, note, action, onFill }: { s: Split; title: ReactNode; note?: ReactNode; action?: ReactNode; onFill?: () => void }) {
  const gain = s.worth - s.cost, rest = s.value - s.worth
  const full = Math.max(s.cost, s.worth) + rest || 1
  const w = (n: number) => ({ '--w': `${(Math.max(0, n) / full) * 100}%` }) as CSSProperties
  return (
    <section className="iv-panel iv-origin">
      <header><div>{title}{note && <p>{note}</p>}</div>{action}</header>
      {s.cost > 0 ? <>
        <div className="iv-stack" aria-hidden>
          <i className="paid" style={w(Math.min(s.cost, s.worth))} />
          {Math.abs(gain) >= .5 && <i className={gain >= 0 ? 'won' : 'lost'} style={w(Math.abs(gain))} />}
          {rest >= .5 && <i className="rest" style={w(rest)} />}
        </div>
        <dl className="iv-sumline">
          <div className="paid"><dt>{tr('Payé')}</dt><dd>{fmt(s.cost)}</dd></div>
          <div className={gain >= 0 ? 'won' : 'lost'}><dt>{tr(gain >= 0 ? 'Gagné' : 'Perdu')}</dt><dd>{money(gain)}</dd><Pill v={(gain / s.cost) * 100} /></div>
          {s.missing > 0 && <div className="rest"><dt>{tr(s.missing > 1 ? '{n} objets sans prix payé' : '1 objet sans prix payé', { n: s.missing })}</dt><dd>+{fmt(rest)}</dd>
            {onFill ? <button type="button" className="btn sm" onClick={onFill}>{tr('Noter les prix')}</button> : <Link to="/investir/positions?voir=sans" className="btn sm">{tr('Noter les prix')}</Link>}</div>}
        </dl>
      </> : (
        <div className="iv-tip"><p>{tr('Note ce que tu as payé : Cardora calcule ce que tu as gagné ou perdu sur chaque objet.')}</p>
          {onFill ? <button type="button" className="btn primary" onClick={onFill}>{tr('Noter les prix')}</button> : <Link to="/investir/positions?voir=sans" className="btn primary">{tr('Noter les prix')}</Link>}</div>
      )}
    </section>
  )
}

/** La tuile d'un objet : l'image en grand, ce qu'il vaut et ce qu'il a rapporté. */
export function ObjTile({ p, by = 'achat', onEdit, onOpen, state }: { p: Position; by?: 'mois' | 'achat'; onEdit?: () => void; onOpen?: () => void; state?: ReactNode }) {
  const { profit } = useRights(), v = by === 'mois' ? p.ch30 : p.pct
  const inner = <>
    <span className={'iv-tile-pic' + (p.card ? '' : ' iv-prod')}><PosPic p={p} />{p.qty > 1 && <i>×{p.qty}</i>}</span>
    <span className="iv-tile-name"><b>{p.name}</b><small>{p.owned?.grade && <GradeTag by={p.owned.grade.by} g={p.owned.grade.g} size="xs" />}<span>{p.sub}</span></small></span>
    <span className="iv-tile-val"><b>{fmt(p.value)}</b>{(by === 'mois' || profit) && <Pill v={v}>{by === 'achat' && p.gain != null && Math.abs(p.gain) >= 1 ? money(p.gain) : undefined}</Pill>}</span>
  </>
  return (
    <article className="iv-tile" style={{ '--gc': gameColor(p.game) } as CSSProperties}>
      {onOpen ? <button type="button" className="iv-tile-main" onClick={onOpen}>{inner}</button> : <Link to={posUrl(p)} className="iv-tile-main">{inner}</Link>}
      {onEdit && <button type="button" className={'iv-tile-paid' + (p.buy == null ? ' none' : '')} onClick={onEdit} aria-label={tr(p.buy == null ? 'Noter le prix payé : {c}' : 'Changer le prix payé : {c}', { c: p.name })}>{p.buy == null ? tr('Noter le prix payé') : tr('Payé {p}', { p: fmt(p.cost) })}</button>}
      {state && <span className="iv-tile-state">{state}</span>}
    </article>
  )
}

const toNum = (v: string) => { const n = parseFloat(v.replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null }
/** Le prix payé (pour un) et le jour d'achat, enregistrés dès qu'on quitte le champ. */
export function BuyEdit({ p, auto, onSaved, onClose }: { p: Position; auto?: boolean; onSaved?: () => void; onClose?: () => void }) {
  const [v, setV] = useState(p.buy != null ? String(p.buy).replace('.', ',') : '')
  const sealed = () => (getState().sealed ?? []).find(x => x.id === p.id)
  const commit = () => {
    const n = toNum(v)
    if (n === p.buy) return
    onSaved?.()
    if (p.sealed) { const cur = sealed(); if (cur) saveSealed({ ...cur, buy: n }) }
    else setBuy(p.id, n)
    toast(n == null ? tr('Prix d’achat retiré') : tr('Prix d’achat enregistré : {c}', { c: p.name }))
  }
  const setDay = (d: string) => {
    onSaved?.()
    const at = d ? fromDayInput(d) : null
    if (p.sealed) { const cur = sealed(); if (cur) saveSealed({ ...cur, boughtAt: at }) }
    else setBought(p.id, at)
    toast(tr('Date d’achat enregistrée : {c}', { c: p.name }))
  }
  return (
    <form className="iv-edit" onSubmit={e => { e.preventDefault(); commit(); onClose?.() }}>
      <label><span>{tr(p.qty > 1 ? 'Payé pour un' : 'Payé')}</span>
        <span className="iv-eur"><input className="field" inputMode="decimal" autoFocus={auto} aria-label={tr('Prix payé pour un : {c}', { c: p.name })} placeholder="0" value={v} onChange={e => setV(e.target.value)} onBlur={commit} /><i>€</i></span></label>
      <label><span>{tr('Acheté le')}</span>
        <input className={'field' + (p.dated ? '' : ' guess')} type="date" max={dayInput(Date.now())} aria-label={tr('Date d’achat : {c}', { c: p.name })}
          title={p.dated ? undefined : tr('Date d’ajout dans Cardora. Change-la si tu l’as achetée un autre jour.')} value={dayInput(p.bought)} onChange={e => setDay(e.target.value)} /></label>
      {onClose && <button className="btn primary">{tr('Terminé')}</button>}
    </form>
  )
}
export function BuySheet({ p, onClose }: { p: Position; onClose: () => void }) {
  return (
    <Sheet title={tr('Ce que tu as payé')} onClose={onClose}>
      <div className="iv-sheet"><span className={'iv-sheet-pic' + (p.card ? '' : ' iv-prod')}><PosPic p={p} /></span><div><b>{p.name}</b><p>{p.sub}</p><p>{tr('Vaut {p} aujourd’hui', { p: fmt(p.unit) })}</p></div></div>
      <BuyEdit p={p} auto onClose={onClose} />
    </Sheet>
  )
}
