import { t as tr, loc } from '../lib/i18n'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { boughtOn, cancelSale, fmt, saleGain, saleNet, useCollection, type State } from '../lib/store'
import { signed, since } from '../lib/portfolio'
import { CardFace } from '../components/CardFace'
import { kindLabel } from '../components/Sealed'
import { gameName } from '../lib/games'
import { Seg } from '../components/Visuals'
import type { Card } from '../lib/types'
import { toast } from '../lib/toast'
import { SealedPic, SetMark } from '../components/Marks'

type Line = { id: string; type: 'buy' | 'sell'; at: number; name: string; sub: string; qty: number; amount: number; fees?: number; gain?: number | null; card?: Card; sealedKey?: string; pic?: React.ReactNode; saleId?: string; held?: number }
const money = (n: number) => signed(n, fmt)
const cardUrl = (c: Card) => `/carte/${c.game}/${encodeURIComponent(c.setId)}/${encodeURIComponent(c.id)}`
const MONTH = (t: number) => new Date(t).toLocaleDateString(loc(), { month: 'long', year: 'numeric' })
const DAY = (t: number) => new Date(t).toLocaleDateString(loc(), { day: 'numeric', month: 'short' })

/** Tous les mouvements : les achats (cartes et scellé avec un prix payé, à leur date d'achat) et les ventes. */
function lines(s: State): Line[] {
  const out: Line[] = []
  for (const o of Object.values(s.owned)) if (o.buy != null) out.push({ id: 'b' + o.card.key, type: 'buy', at: boughtOn(o), name: o.card.name, sub: o.card.setName ?? o.card.setId, qty: o.qty, amount: o.buy * o.qty, card: o.card })
  for (const x of s.sealed ?? []) if (x.buy != null) out.push({ id: 'b' + x.id, type: 'buy', at: boughtOn(x), name: x.setName || gameName(x.game), sub: tr(kindLabel(x.kind)), qty: x.qty, amount: x.buy * x.qty, sealedKey: x.id, pic: <SealedPic x={x} size={40} /> })
  for (const x of s.sales ?? []) out.push({ id: 's' + x.id, type: 'sell', at: x.at, name: x.card.name, sub: x.card.setName ?? x.card.setId, qty: x.qty, amount: saleNet(x), fees: x.fees, gain: saleGain(x), card: x.card, saleId: x.id, held: x.boughtAt ? Math.max(0, Math.floor((x.at - x.boughtAt) / 864e5)) : undefined })
  return out.sort((a, b) => b.at - a.at)
}

export default function Journal() {
  const s = useCollection()
  const all = useMemo(() => lines(s), [s])
  const [f, setF] = useState<'all' | 'buy' | 'sell'>('all')
  const years = [...new Set(all.map(l => new Date(l.at).getFullYear()))].sort((a, b) => b - a)
  const [year, setYear] = useState<number | null>(null)
  const y = year ?? years[0] ?? new Date().getFullYear()
  const ofYear = all.filter(l => new Date(l.at).getFullYear() === y)
  const bought = ofYear.filter(l => l.type === 'buy').reduce((n, l) => n + l.amount, 0)
  const sold = ofYear.filter(l => l.type === 'sell').reduce((n, l) => n + l.amount, 0)
  const fees = ofYear.reduce((n, l) => n + (l.fees ?? 0), 0)
  const real = ofYear.filter(l => l.gain != null).reduce((n, l) => n + (l.gain ?? 0), 0)

  const shown = ofYear.filter(l => f === 'all' || l.type === f)
  const months: [string, Line[]][] = []
  for (const l of shown) { const m = MONTH(l.at); const last = months[months.length - 1]; if (last?.[0] === m) last[1].push(l); else months.push([m, [l]]) }

  return (
    <div className="stack fade-in inv" style={{ gap: 20 }}>
      <div className="sec-h"><h1>{tr('Achats et ventes')}</h1>
        {years.length > 1 && <select className="field sm" value={y} onChange={e => setYear(Number(e.target.value))} aria-label={tr('Année')}>{years.map(v => <option key={v} value={v}>{v}</option>)}</select>}
      </div>

      <section className="ps-sum">
        <div><span>{tr('Acheté en {y}', { y })}</span><b className="num">{fmt(bought)}</b></div>
        <div><span>{tr('Vendu en {y}', { y })}</span><b className="num">{fmt(sold)}</b><small className="muted">{tr('frais déduits')}</small></div>
        <div><span>{tr('Bénéfice réalisé')}</span><b className={'num ' + (real >= 0 ? 'up' : 'down')}>{money(real)}</b></div>
        <div><span>{tr('Frais payés')}</span><b className="num">{fmt(fees)}</b></div>
      </section>

      <Seg value={f} onChange={setF} options={[['all', tr('Tout')], ['buy', tr('Achats')], ['sell', tr('Ventes')]]} />

      {all.length === 0 ? (
        <div className="box stack" style={{ gap: 8 }}>
          <b>{tr('Rien pour l’instant')}</b>
          <p className="muted small">{tr('Note le prix payé d’une carte (sur sa fiche ou dans Positions) : l’achat apparaît ici. Quand tu vends, touche « J’ai vendu cette carte » sur sa fiche.')}</p>
          <Link to="/investir/positions?voir=sans" className="link small">{tr('Noter mes prix d’achat')}</Link>
        </div>
      ) : months.length === 0 ? <p className="muted small box">{tr('Rien sur cette période.')}</p> : months.map(([m, ls]) => {
        const net = ls.reduce((n, l) => n + (l.type === 'sell' ? l.amount : -l.amount), 0)
        return (
          <section key={m} className="stack" style={{ gap: 8 }}>
            <div className="jr-month"><h3>{m}</h3><span className="num small muted" title={tr('Ventes moins achats du mois')}>{money(net)}</span></div>
            <div className="box pf-list">
              {ls.map(l => (
                <div key={l.id} className="jr-row">
                  <span className={'jr-tag ' + l.type}>{l.type === 'buy' ? tr('Achat') : tr('Vente')}</span>
                  {l.card ? <Link to={cardUrl(l.card)} className="pf-pic"><CardFace card={l.card} /></Link> : <Link to={`/investir/scelle?voir=${l.sealedKey}`} className="pf-pic">{l.pic}</Link>}
                  <span className="pf-txt"><b className="ellipsis">{l.qty > 1 ? `${l.qty} × ` : ''}{l.name}</b><small className="ellipsis muted set-line">{l.card && <SetMark game={l.card.game} setId={l.card.setId} name={l.card.setName} />}{DAY(l.at)}, {l.sub}</small></span>
                  <span className="pf-val">
                    <b className="num">{l.type === 'buy' ? '−' : '+'}{fmt(l.amount)}</b>
                    {l.type === 'sell' && l.gain != null && <small className={l.gain >= 0 ? 'up' : 'down'}>{tr('bénéfice')} {money(l.gain)}</small>}
                    {l.type === 'sell' && !!l.fees && <small className="muted">{tr('frais')} {fmt(l.fees)}</small>}
                    {l.held != null && <small className="muted">{tr('gardée {d}', { d: since(l.held, tr) })}</small>}
                    {l.saleId && <button className="link tiny jr-undo" onClick={() => { if (confirm(tr('Annuler cette vente ? La carte revient dans ta collection.'))) { cancelSale(l.saleId!); toast(tr('Vente annulée, la carte est revenue dans ta collection')) } }}>{tr('Annuler la vente')}</button>}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )
      })}
      <p className="muted tiny">{tr('Un achat est daté du jour où tu l’as acheté, si tu l’as noté (sinon du jour où tu l’as ajouté à Cardora). Garde tes factures et tes reçus : ce journal ne remplace pas une comptabilité.')}</p>
    </div>
  )
}
