import { t as tr, loc } from '../lib/i18n'
import { useMemo, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { useRights } from '../lib/plus'
import { cancelSale, fmt, useCollection } from '../lib/store'
import { moves, totals, type Move } from '../lib/journal'
import { since } from '../lib/portfolio'
import { CardFace } from '../components/CardFace'
import { kindLabel } from '../components/Sealed'
import { SellPick } from '../components/SellPick'
import { gameName } from '../lib/games'
import { ILeft, IRight } from '../components/Icons'
import { toast } from '../lib/toast'
import { GradeTag, SealedPic } from '../components/Marks'
import { Pill, Pills, money, tone } from '../components/Money'

const monthOf = (t: number) => new Date(t).getMonth()
const monthName = (y: number, m: number, how: 'long' | 'short') => new Date(y, m, 15).toLocaleDateString(loc(), { month: how }).replace('.', '')
const day = (t: number) => new Date(t).toLocaleDateString(loc(), { day: 'numeric', month: 'short' })
const PAGE = 30

function Row({ m }: { m: Move }) {
  const { profit } = useRights()
  const sell = m.type === 'sell'
  const to = m.card ? `/carte/${m.card.game}/${encodeURIComponent(m.card.setId)}/${encodeURIComponent(m.card.id)}` : `/investir/scelle?voir=${m.sealed!.id}`
  const name = m.card?.name ?? (m.sealed!.setName || gameName(m.sealed!.game))
  const sub = m.card ? m.card.setName ?? m.card.setId : tr(kindLabel(m.sealed!.kind))
  const undo = () => {
    if (!confirm(tr('Annuler cette vente ? La carte revient dans ta collection.'))) return
    cancelSale(m.saleId!); toast(tr('Vente annulée, la carte est revenue dans ta collection'))
  }
  return (
    <li className={'iv-row move ' + m.type}>
      <Link to={to} className="iv-row-main">
        <span className={'iv-row-pic' + (m.card ? '' : ' iv-prod')}>{m.card ? <CardFace card={m.card} /> : <SealedPic x={m.sealed!} size={54} />}</span>
        <span className="iv-row-name"><b>{m.qty > 1 ? `${m.qty} × ` : ''}{name}</b><small>{m.grade && <GradeTag by={m.grade.by} g={m.grade.g} size="xs" />}<span>{sub}</span></small></span>
      </Link>
      <span className="iv-when">
        <b className={'iv-tag ' + m.type}>{tr(sell ? 'Vendu le {d}' : m.dated ? 'Acheté le {d}' : 'Ajouté le {d}', { d: day(m.at) })}</b>
        {sell && <small>{m.paid != null && <>{tr('payé {p}', { p: fmt(m.paid) })}{m.held != null && <>, {tr('gardé {d}', { d: since(m.held, tr) })}</>} </>}<button type="button" onClick={undo}>{tr('Annuler la vente')}</button></small>}
      </span>
      <span className="iv-row-val"><b>{sell ? '+' : '−'}{fmt(Math.abs(m.amount))}</b>{m.gain != null && profit && <Pill v={m.gain}>{money(m.gain)}</Pill>}</span>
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
    <div className="iv">
      {all.length === 0 ? (
        <section className="iv-panel iv-none">
          <h1>{tr('Achats et ventes')}</h1>
          <p>{tr('Note ce que tu as payé tes cartes et à combien tu les vends : Cardora garde la trace mois par mois et calcule ton bénéfice, frais déduits.')}</p>
          <div className="iv-acts"><Link to="/investir/positions?voir=sans" className="btn primary">{tr('Noter mes prix d’achat')}</Link>{canSell && <button type="button" className="btn" onClick={() => setSelling(true)}>{tr('Noter une vente')}</button>}</div>
        </section>
      ) : <>
        <section className="iv-panel iv-year">
          <header>
            <div>
              <h1><span>{tr(t.gain < 0 ? 'Perdu en vendant, {w}' : 'Gagné en vendant, {w}', { w: when })}</span> <b className={t.known ? tone(t.gain) : ''}>{t.known ? money(t.gain) : fmt(0)}</b></h1>
              <p>{t.sales === 0 ? tr('Aucune vente notée') : t.known < t.sales
                ? tr('{n} sur {t} ventes ont un prix d’achat noté', { n: t.known, t: t.sales })
                : tr(t.sales > 1 ? '{n} ventes, frais déduits' : '1 vente, frais déduits', { n: t.sales })}</p>
            </div>
            <div className="iv-yearnav">
              <button type="button" disabled={at >= years.length - 1} onClick={() => go(years[at + 1])} aria-label={tr('Année précédente')}><ILeft /></button>
              <b aria-live="polite">{y}</b>
              <button type="button" disabled={at <= 0} onClick={() => go(years[at - 1])} aria-label={tr('Année suivante')}><IRight /></button>
            </div>
          </header>
          <div className="iv-months" role="group" aria-label={tr('Mois par mois')}>
            {bars.map((b, m) => (
              <button key={m} type="button" aria-pressed={month === m} disabled={!b.bought && !b.sales} onClick={() => { setMonth(month === m ? null : m); setShown(PAGE) }}
                aria-label={tr('{m} : acheté {a}, vendu {v}', { m: monthName(y, m, 'long'), a: fmt(b.bought), v: fmt(b.sold) })}>
                <span><i className="buy" data-on={b.bought > 0 || undefined} style={{ '--h': b.bought / max } as CSSProperties} /><i className="sell" data-on={b.sold > 0 || undefined} style={{ '--h': b.sold / max } as CSSProperties} /></span>
                <em>{monthName(y, m, 'short')}</em>
              </button>
            ))}
          </div>
          <dl className="iv-sumline">
            <div className="paid"><dt>{tr('Acheté')}</dt><dd>{fmt(t.bought)}</dd></div>
            <div className="sold"><dt>{tr('Vendu')}</dt><dd>{fmt(t.sold)}</dd></div>
            <div className="rest"><dt>{tr('Frais payés')}</dt><dd>{fmt(t.fees)}</dd></div>
          </dl>
        </section>

        <div className="iv-filters">
          <Pills label={tr('Filtrer')} value={f} onChange={v => { setF(v); setShown(PAGE) }} options={[['all', tr('Tout')], ['buy', tr('Achats')], ['sell', tr('Ventes')]]} />
          {month != null && <button type="button" className="btn sm" onClick={() => setMonth(null)}>{tr('Voir toute l’année {y}', { y })}</button>}
          <div className="iv-acts"><Link to="/investir/positions?voir=sans" className="btn">{tr('Noter un achat')}</Link>{canSell && <button type="button" className="btn primary" onClick={() => setSelling(true)}>{tr('Noter une vente')}</button>}</div>
        </div>

        {list.length === 0 ? <p className="iv-panel iv-none">{tr('Rien sur cette période.')}</p> : groups.map(([m, ls]) => (
          <section key={m} className="iv-sec">
            <header><h2 className="iv-month">{monthName(y, m, 'long')}</h2><p>{[bars[m].bought > 0 && f !== 'sell' && tr('acheté {a}', { a: fmt(bars[m].bought) }), bars[m].sales > 0 && f !== 'buy' && tr('vendu {a}', { a: fmt(bars[m].sold) })].filter(Boolean).join(', ')}</p></header>
            <ul className="iv-panel iv-rows">{ls.map(l => <Row key={l.id} m={l} />)}</ul>
          </section>
        ))}
        {list.length > shown && <button type="button" className="btn iv-more" onClick={() => setShown(n => n + PAGE)}>{tr('Voir la suite ({n})', { n: list.length - shown })}</button>}
        <p className="iv-foot">{tr('Un achat est daté du jour où tu l’as acheté, si tu l’as noté (sinon du jour où tu l’as ajouté à Cardora). Garde tes factures et tes reçus : ce journal ne remplace pas une comptabilité.')}</p>
      </>}
      {selling && <SellPick onClose={() => setSelling(false)} />}
    </div>
  )
}
