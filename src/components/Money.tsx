import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { t as tr, loc } from '../lib/i18n'
import { gameColor, gameName, imgLarge } from '../lib/games'
import { dayInput, fmt, fromDayInput, getState, saveSealed, setBought, setBuy } from '../lib/store'
import { pctTxt, posUrl, signed, type Position } from '../lib/portfolio'
import { toast } from '../lib/toast'
import { CardFace } from './CardFace'
import { GradeTag, SealedPic } from './Marks'
import { Sheet } from './Sheet'
import { CountUp } from './Brand'

/* Les briques d'Investissement : la valeur et sa courbe, la barre « payé + gagné »,
   les plus grosses cartes, la tuile d'un objet, les pastilles. Styles dans src/money.css. */

export const money = (n: number) => signed(n, fmt)
export const tone = (n: number | null | undefined) => (n == null ? '' : n >= 0 ? 'up' : 'down')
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
/** La même en grand (illustration nette) ; si elle ne marche pas, la petite. */
function BigPic({ p }: { p: Position }) {
  const [bad, setBad] = useState(false)
  if (!p.card?.image || bad) return <PosPic p={p} />
  return <img src={imgLarge(p.card)} alt="" loading="lazy" draggable={false} onError={() => setBad(true)} />
}

export interface Day { d: string; v: number; paid: number }
export interface Range { k: string; label: string; ch: number | null; pct: number | null }

/** Le haut du Portefeuille : la valeur, mes plus belles cartes, la courbe et les périodes avec leur gain. */
export function Hero({ total, days, ranges, range, setRange, top, noBuy }: { total: number; days: Day[]; ranges: Range[]; range: string; setRange: (k: string) => void; top: Position[]; noBuy?: boolean }) {
  // Rien n'a bougé : pas de rangée de « +0,00 € »
  const still = ranges.every(r => Math.abs(r.ch ?? 0) < .005)
  const [at, setAt] = useState<number | null>(null)
  const cur = ranges.find(r => r.k === range)
  const on = at != null && days[at] ? days[at] : null
  useEffect(() => setAt(null), [range])
  return (
    <section className="iv-hero">
      <div className="iv-hero-top">
        <div>
          <h1>{tr('Mon portefeuille')}</h1>
          <b className="iv-total">{on ? fmt(on.v) : <CountUp value={total} />}</b>
          {on ? <p className="iv-hero-sub">{dayTxt(on.d)}{on.paid > 0 && <>, {tr('{p} payés', { p: fmt(on.paid) })}</>}</p>
            : still ? days.length < 2 && !noBuy && <p className="iv-hero-sub">{tr('La courbe se remplit chaque jour où tu ouvres l’appli.')}</p>
            : cur?.ch != null ? <p className="iv-hero-sub"><span className={'iv-hero-ch ' + tone(cur.ch)}>{money(cur.ch)}</span> {tr(cur.ch >= 0 ? 'gagnés' : 'perdus')} {tr(cur.label)}{cur.pct != null && <> ({pctTxt(cur.pct)})</>}</p>
            : null}
          {noBuy && !on && <Link to="/investir/positions?voir=sans" className="btn primary iv-add">{tr('Ajoute tes prix d’achat')}</Link>}
        </div>
        {top.length > 0 && (
          <div className={'iv-fan n' + top.length}>
            {top.map(p => <Link key={p.id} to={posUrl(p)} aria-label={`${p.name}, ${fmt(p.unit)}`}><BigPic p={p} /></Link>)}
          </div>
        )}
      </div>
      {days.length > 1 && <Curve days={days} at={at} setAt={setAt} />}
      {!still && (
        <div className="iv-ranges" role="group" aria-label={tr('Période')}>
          {ranges.map(r => (
            <button key={r.k} type="button" aria-pressed={range === r.k} onClick={() => setRange(r.k)}>
              <span>{RANGE_SHORT[r.k] ? tr(RANGE_SHORT[r.k]) : r.k}</span><b className={tone(r.ch)}>{r.ch == null ? '' : money(r.ch)}</b>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
const RANGE_SHORT: Record<string, string> = { '7': '1 semaine', '30': '1 mois', '90': '3 mois', '365': '1 an', all: 'Tout' }

function Curve({ days, at, setAt }: { days: Day[]; at: number | null; setAt: (n: number | null) => void }) {
  const id = useId().replace(/:/g, '')
  const W = 1000, H = 240, P = 14
  const showPaid = days.some(d => d.paid > 0)
  const all = days.flatMap(d => (showPaid ? [d.v, d.paid] : [d.v]))
  const lo = Math.min(...all), hi = Math.max(...all), span = hi - lo || Math.max(1, hi * .1)
  const X = (i: number) => (i * W) / (days.length - 1), Y = (v: number) => P + (1 - (v - lo) / span) * (H - 2 * P)
  const line = days.map((d, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(d.v).toFixed(1)}`).join('')
  const paid = days.map((d, i) => (i ? `H${X(i).toFixed(1)}V${Y(d.paid).toFixed(1)}` : `M0,${Y(d.paid).toFixed(1)}`)).join('')
  const i = at ?? days.length - 1
  const pick = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    setAt(Math.max(0, Math.min(days.length - 1, Math.round(((e.clientX - r.left) / r.width) * (days.length - 1)))))
  }
  return (
    <div className="iv-curve">
      <div className="iv-plot" onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setAt(null)} onPointerCancel={() => setAt(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={tr('Valeur de {a} à {b}', { a: fmt(days[0].v), b: fmt(days[days.length - 1].v) })}>
          <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity=".12" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
          <path d={`${line}L${W},${H}L0,${H}Z`} fill={`url(#${id})`} />
          {showPaid && <path d={paid} className="iv-line paid" vectorEffect="non-scaling-stroke" />}
          <path d={line} className="iv-line" vectorEffect="non-scaling-stroke" />
          {at != null && <line x1={X(i)} x2={X(i)} y1="0" y2={H} className="iv-cross" vectorEffect="non-scaling-stroke" />}
        </svg>
        <i className="iv-dot" style={{ left: `${(X(i) / W) * 100}%`, top: `${(Y(days[i].v) / H) * 100}%` }} />
      </div>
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

/** Les plus grosses lignes : la carte entière, ce qu'elle vaut et sa part du total. */
export function TopHeld({ list, by }: { list: Position[]; by: 'mois' | 'achat' }) {
  const total = list.reduce((n, p) => n + p.value, 0) || 1
  return (
    <div className="iv-top">
      {[...list].sort((a, b) => b.value - a.value).slice(0, 6).map(p => {
        const share = (p.value / total) * 100
        return (
          <Link key={p.id} to={posUrl(p)}>
            <span className={'iv-top-pic' + (p.card ? '' : ' iv-prod')}><BigPic p={p} /></span>
            <b title={p.name}>{p.qty > 1 ? `${p.qty} × ` : ''}{p.name}</b>
            <strong>{fmt(p.value)}</strong>
            <span className="iv-share"><i style={{ '--w': `${share}%` } as CSSProperties} /></span>
            <small>{tr('{p} % du total', { p: Math.max(1, Math.round(share)) })}<Pill v={by === 'mois' ? p.ch30 : p.pct} /></small>
          </Link>
        )
      })}
    </div>
  )
}

/** La carte vedette d'un classement : grande image, prix d'avant et prix du jour. */
export function Star({ p, by }: { p: Position; by: 'mois' | 'achat' }) {
  const v = by === 'mois' ? p.ch30 : p.pct
  const before = by === 'mois' ? p.owned?.price?.avg30 != null && p.ch30 != null ? p.unit! / (1 + p.ch30 / 100) : p.sealed?.avg30 ?? null : p.buy
  return (
    <Link to={posUrl(p)} className={'iv-star ' + tone(v)}>
      <span className={'iv-star-pic' + (p.card ? '' : ' iv-prod')}><BigPic p={p} /></span>
      <span className="iv-star-txt">
        <b className="iv-star-pct">{pctTxt(v)}</b>
        <span className="iv-star-name">{p.name}</span>
        <small>{p.sub}</small>
        {before != null && <span className="iv-from"><span><small>{tr(by === 'mois' ? 'En moyenne ce mois-ci' : 'Payé')}</small><b>{fmt(before)}</b></span><span><small>{tr('Aujourd’hui')}</small><b>{fmt(p.unit)}</b></span></span>}
      </span>
    </Link>
  )
}

/** La tuile d'un objet : l'image en grand, ce qu'il vaut et ce qu'il a rapporté. */
export function ObjTile({ p, by = 'achat', onEdit, onOpen, state }: { p: Position; by?: 'mois' | 'achat'; onEdit?: () => void; onOpen?: () => void; state?: ReactNode }) {
  const v = by === 'mois' ? p.ch30 : p.pct
  const inner = <>
    <span className={'iv-tile-pic' + (p.card ? '' : ' iv-prod')}><PosPic p={p} />{p.qty > 1 && <i>×{p.qty}</i>}</span>
    <span className="iv-tile-name"><b>{p.name}</b><small>{p.owned?.grade && <GradeTag by={p.owned.grade.by} g={p.owned.grade.g} size="xs" />}<span>{p.sub}</span></small></span>
    <span className="iv-tile-val"><b>{fmt(p.value)}</b><Pill v={v}>{by === 'achat' && p.gain != null && Math.abs(p.gain) >= 1 ? money(p.gain) : undefined}</Pill></span>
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
