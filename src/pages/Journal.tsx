import { t as tr, loc } from '../lib/i18n'
import { useMemo, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { cancelSale, fmt, useCollection } from '../lib/store'
import { moves, totals, type Move } from '../lib/journal'
import { signed, since } from '../lib/portfolio'
import { CardFace } from '../components/CardFace'
import { kindLabel } from '../components/Sealed'
import { SellPick } from '../components/SellPick'
import { gameName } from '../lib/games'
import { Seg } from '../components/Visuals'
import { toast } from '../lib/toast'
import { GradeTag, SealedPic } from '../components/Marks'

const money = (n: number) => signed(n, fmt)
const monthOf = (t: number) => new Date(t).getMonth()
const monthName = (y: number, m: number, how: 'long' | 'narrow') => new Date(y, m, 15).toLocaleDateString(loc(), { month: how })
const day = (t: number) => new Date(t).toLocaleDateString(loc(), { day: 'numeric', month: 'short' })
const PAGE = 30

function Row({ m }: { m: Move }) {
  const sell = m.type === 'sell'
  const to = m.card ? `/carte/${m.card.game}/${encodeURIComponent(m.card.setId)}/${encodeURIComponent(m.card.id)}` : `/investir/scelle?voir=${m.sealed!.id}`
  const name = m.card?.name ?? (m.sealed!.setName || gameName(m.sealed!.game))
  const sub = m.card ? m.card.setName ?? m.card.setId : tr(kindLabel(m.sealed!.kind))
  const undo = () => {
    if (!confirm(tr('Annuler cette vente ? La carte revient dans ta collection.'))) return
    cancelSale(m.saleId!); toast(tr('Vente annulée, la carte est revenue dans ta collection'))
  }
  return (
    <li className={'po-row jl-row' + (sell ? ' sell' : '')}>
      <Link to={to} className="po-item">
        <span className="po-pic">{m.card ? <CardFace card={m.card} /> : <SealedPic x={m.sealed!} size={54} />}</span>
        <span className="po-txt">
          <b>{m.qty > 1 ? `${m.qty} × ` : ''}{name}</b>
          <small>{m.grade && <GradeTag by={m.grade.by} g={m.grade.g} size="xs" />}<span className="ellipsis">{sub}</span></small>
        </span>
      </Link>
      <span className="jl-when">
        <b>{tr(sell ? 'Vente le {d}' : m.dated ? 'Achat le {d}' : 'Ajout le {d}', { d: day(m.at) })}</b>
        {sell && m.paid != null && <small>{tr('Payé {p}', { p: fmt(m.paid) })}{m.held != null && <>, {tr('gardée {d}', { d: since(m.held, tr) })}</>}</small>}
        {sell && <button type="button" onClick={undo}>{tr('Annuler la vente')}</button>}
      </span>
      <span className="po-val"><b className="num">{sell ? '+' : '−'}{fmt(Math.abs(m.amount))}</b>{m.fees > 0 && <small>{tr('frais {p} déduits', { p: fmt(m.fees) })}</small>}</span>
      <span className={'po-gain ' + (m.gain == null ? '' : m.gain >= 0 ? 'up' : 'down')}>{m.gain != null && <><b className="num">{money(m.gain)}</b><small>{tr(m.gain >= 0 ? 'de bénéfice' : 'de perte')}</small></>}</span>
    </li>
  )
}

export default function Journal() {
  const s = useCollection()
  const all = useMemo(() => moves(s), [s])
  const [f, setF] = useState<'all' | 'buy' | 'sell'>('all')
  const years = [...new Set(all.map(l => new Date(l.at).getFullYear()))].sort((a, b) => b - a)
  const [year, setYear] = useState<number | null>(null)
  const [month, setMonth] = useState<number | null>(null)
  const [shown, setShown] = useState(PAGE)
  const [selling, setSelling] = useState(false)
  const y = year != null && years.includes(year) ? year : years[0] ?? new Date().getFullYear()
  const at = years.indexOf(y)
  const go = (n: number) => { setYear(n); setMonth(null); setShown(PAGE) }

  const ofYear = all.filter(l => new Date(l.at).getFullYear() === y)
  const bars = Array.from({ length: 12 }, (_, m) => totals(ofYear.filter(l => monthOf(l.at) === m)))
  const t = month == null ? totals(ofYear) : bars[month]
  const max = Math.max(1, ...bars.map(b => Math.max(b.bought, b.sold)))
  const when = month == null ? String(y) : `${monthName(y, month, 'long')} ${y}`

  const list = ofYear.filter(l => (month == null || monthOf(l.at) === month) && (f === 'all' || l.type === f))
  const groups: [number, Move[]][] = []
  for (const l of list.slice(0, shown)) { const m = monthOf(l.at), last = groups[groups.length - 1]; if (last?.[0] === m) last[1].push(l); else groups.push([m, [l]]) }
  const canSell = Object.keys(s.owned).length > 0

  return (
    <div className="stack fade-in inv" style={{ gap: 18 }}>
      <div className="sec-h jl-top"><h1>{tr('Achats et ventes')}</h1>
        {(all.length > 0 || canSell) && <div className="jl-acts">
          <Link to="/investir/positions?voir=sans" className="btn sm">{tr('Noter un achat')}</Link>
          {canSell && <button className="btn sm primary" onClick={() => setSelling(true)}>{tr('Noter une vente')}</button>}
        </div>}
      </div>

      {all.length === 0 ? (
        <section className="po-empty">
          <p>{tr('Note ce que tu as payé tes cartes et à combien tu les vends : Cardora garde la trace mois par mois et calcule ton bénéfice, frais déduits.')}</p>
          <Link to="/investir/positions?voir=sans" className="btn primary">{tr('Noter mes prix d’achat')}</Link>
        </section>
      ) : <>
        <section className="po-sum jl-sum">
          <div className="jl-year">
            <button type="button" disabled={at >= years.length - 1} onClick={() => go(years[at + 1])} aria-label={tr('Année précédente')}>‹</button>
            <b aria-live="polite">{y}</b>
            <button type="button" disabled={at <= 0} onClick={() => go(years[at - 1])} aria-label={tr('Année suivante')}>›</button>
          </div>
          <div className="po-total">
            <span>{tr(t.gain < 0 ? 'Perte sur tes ventes, {w}' : 'Bénéfice sur tes ventes, {w}', { w: when })}</span>
            <b className={'num ' + (t.known ? (t.gain >= 0 ? 'up' : 'down') : '')}>{t.known ? money(t.gain) : fmt(0)}</b>
            <small>{t.sales === 0 ? tr('Aucune vente notée') : t.known < t.sales
              ? tr('{n} sur {t} ventes ont un prix d’achat noté', { n: t.known, t: t.sales })
              : tr(t.sales > 1 ? '{n} ventes' : '{n} vente', { n: t.sales })}</small>
          </div>
          <div className="jl-chart" role="group" aria-label={tr('Mois par mois')}>
            {bars.map((b, m) => (
              <button key={m} type="button" aria-pressed={month === m} disabled={!b.bought && !b.sales} className={month != null && month !== m ? 'dim' : ''}
                onClick={() => { setMonth(month === m ? null : m); setShown(PAGE) }}
                aria-label={tr('{m} : acheté {a}, vendu {v}', { m: monthName(y, m, 'long'), a: fmt(b.bought), v: fmt(b.sold) })}>
                <span><i style={{ '--h': b.bought / max } as CSSProperties} /><i className="s" style={{ '--h': b.sold / max } as CSSProperties} /></span>
                <em>{monthName(y, m, 'narrow')}</em>
              </button>
            ))}
          </div>
          <dl className="jl-facts">
            <div><dt className="b">{tr('Acheté')}</dt><dd className="num">{fmt(t.bought)}</dd></div>
            <div><dt className="s">{tr('Vendu, frais déduits')}</dt><dd className="num">{fmt(t.sold)}</dd></div>
            <div><dt>{tr('Frais payés')}</dt><dd className="num">{fmt(t.fees)}</dd></div>
          </dl>
        </section>

        <div className="jl-tools">
          <Seg value={f} onChange={v => { setF(v); setShown(PAGE) }} options={[['all', tr('Tout')], ['buy', tr('Achats')], ['sell', tr('Ventes')]]} />
          {month != null && <button className="link" onClick={() => setMonth(null)}>{tr('Voir toute l’année {y}', { y })}</button>}
        </div>

        {list.length === 0 ? <p className="muted small box">{tr('Rien sur cette période.')}</p> : groups.map(([m, ls]) => (
          <section key={m} className="stack" style={{ gap: 10 }}>
            <div className="jl-month">
              <h2>{monthName(y, m, 'long')}</h2>
              <span>{[bars[m].bought > 0 && f !== 'sell' && tr('acheté {a}', { a: fmt(bars[m].bought) }), bars[m].sales > 0 && f !== 'buy' && tr('vendu {a}', { a: fmt(bars[m].sold) })].filter(Boolean).join(', ')}</span>
            </div>
            <ul className="po-list">{ls.map(l => <Row key={l.id} m={l} />)}</ul>
          </section>
        ))}
        {list.length > shown && <button className="btn po-more" onClick={() => setShown(n => n + PAGE)}>{tr('Voir la suite ({n})', { n: list.length - shown })}</button>}
      </>}
      <p className="muted tiny">{tr('Un achat est daté du jour où tu l’as acheté, si tu l’as noté (sinon du jour où tu l’as ajouté à Cardora). Garde tes factures et tes reçus : ce journal ne remplace pas une comptabilité.')}</p>
      {selling && <SellPick onClose={() => setSelling(false)} />}
    </div>
  )
}
