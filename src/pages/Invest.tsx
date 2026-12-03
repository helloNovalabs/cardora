import { t as tr } from '../lib/i18n'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { tcgSealedPrice } from '../lib/tcg'
import { fmt, getState, saveSealed, toEur, useCollection } from '../lib/store'
import { KIND_LABEL, pctTxt, perf, posUrl, signed, since, summary, type Position } from '../lib/portfolio'
import { CountUp } from '../components/Brand'
import { Seg, ValueChart } from '../components/Visuals'
import { CardFace } from '../components/CardFace'
import { SealedArt } from '../components/Sealed'
import { gameColor, gameName } from '../lib/games'
import { VsMarket } from '../components/InvestMore'

const money = (n: number) => signed(n, fmt)
const PERIODS: [string, string, number | null][] = [['1', 'Hier', 1], ['7', '7 jours', 7], ['30', '30 jours', 30], ['365', '1 an', 365], ['all', 'Depuis le début', null]]

/** Petite image d'une ligne du portefeuille : la carte, ou le dessin du produit scellé. */
export function PosPic({ p }: { p: Position }) {
  if (p.card) return <CardFace card={p.card} />
  const x = p.sealed!
  return x.image ? <img className="sealed-photo" src={x.image} alt="" loading="lazy" /> : <SealedArt kind={x.kind} color={gameColor(x.game)} logo={x.logo} label={x.setName ?? gameName(x.game)} size={44} invert={x.game === 'magic'} />
}

export default function Invest() {
  const s = useCollection()
  const sum = useMemo(() => summary(s), [s])
  const [range, setRange] = useState<'30' | '90' | '365' | 'all'>('90')

  // Les produits scellés liés à TCGplayer suivent leur prix tout seuls (une fois par jour).
  useEffect(() => {
    const day = 20 * 3600 * 1000
    for (const x of getState().sealed ?? []) {
      if (!x.src || (x.valueAt && Date.now() - x.valueAt < day)) continue
      tcgSealedPrice(x.src).then(p => {
        const v = toEur(p)
        if (v == null) return
        const cur = (getState().sealed ?? []).find(y => y.id === x.id)
        if (cur) saveSealed({ ...cur, value: Math.round(v * 100) / 100, valueAt: Date.now() })
      }).catch(() => {})
    }
  }, [])

  const hist = s.history ?? []
  const shown = useMemo(() => {
    if (range === 'all') return hist
    const from = new Date(Date.now() - Number(range) * 864e5).toLocaleDateString('sv-SE')
    return hist.filter(x => x.d >= from)
  }, [hist, range])

  const total = sum.value
  if (total <= 0 && !sum.pos.length) return <Empty />

  const top = [...sum.pos].sort((a, b) => b.value - a.value).slice(0, 5)
  const topShare = total ? (top.reduce((n, p) => n + p.value, 0) / total) * 100 : 0
  const withGain = sum.pos.filter(p => p.gain != null)
  const winners = [...withGain].filter(p => p.gain! > 0).sort((a, b) => b.gain! - a.gain!).slice(0, 5)
  const losers = [...withGain].filter(p => p.gain! < 0).sort((a, b) => a.gain! - b.gain!).slice(0, 5)
  const moving = sum.pos.filter(p => p.ch30 != null && Math.abs(p.ch30) >= 3)
  const ups = [...moving].filter(p => p.ch30! > 0).sort((a, b) => b.ch30! - a.ch30!).slice(0, 5)
  const downs = [...moving].filter(p => p.ch30! < 0).sort((a, b) => a.ch30! - b.ch30!).slice(0, 5)

  return (
    <div className="stack fade-in inv" style={{ gap: 30 }}>
      <section className="pf-hero">
        <div className="pf-top">
          <div className="stack" style={{ gap: 4 }}>
            <span className="kicker">{tr('Valeur du portefeuille')}</span>
            <CountUp value={total} className="num value-big" />
            {sum.cost > 0 && (
              <p className="small">
                <b className={sum.latent >= 0 ? 'up' : 'down'}>{money(sum.latent)} ({pctTxt(sum.latentPct)})</b>
                <span className="muted"> {tr('de plus-value sur ce que tu as payé')}</span>
              </p>
            )}
          </div>
          <Seg value={range} onChange={setRange} options={[['30', tr('1 mois')], ['90', tr('3 mois')], ['365', tr('1 an')], ['all', tr('Tout')]]} />
        </div>
        {shown.length > 1 ? <ValueChart points={shown} label={tr('Valeur du portefeuille')} /> : <div className="vchart empty-chart muted small">{tr('Cardora note la valeur chaque jour où tu ouvres l’appli : la courbe se remplit avec le temps.')}</div>}
        <div className="pf-perf">
          {PERIODS.map(([k, label, days]) => {
            const r = perf(hist, total, days)
            return (
              <div key={k}>
                <span>{tr(label)}</span>
                <b className={'num ' + (r == null ? 'muted' : r.ch >= 0 ? 'up' : 'down')}>{r == null ? '—' : money(r.ch)}</b>
                <small className="muted">{r?.pct != null ? pctTxt(r.pct) : ' '}</small>
              </div>
            )
          })}
        </div>
      </section>

      <section className="pf-kpis">
        <div><span>{tr('Investi')}</span><b className="num">{sum.cost > 0 ? fmt(sum.cost) : '—'}</b><small>{tr('ce que tu as payé pour ce que tu as encore')}</small></div>
        <div><span>{tr('Plus-value latente')}</span><b className={'num ' + (sum.latent >= 0 ? 'up' : 'down')}>{sum.cost > 0 ? money(sum.latent) : '—'}</b><small>{tr('si tu vendais tout au prix du jour')}</small></div>
        <div><span>{tr('Bénéfice réalisé')}</span><b className={'num ' + (sum.realized >= 0 ? 'up' : 'down')}>{(s.sales ?? []).length ? money(sum.realized) : '—'}</b><small>{tr('avec tes ventes, frais déduits')}</small></div>
        <div><span>{tr('Rendement total')}</span><b className={'num ' + ((sum.totalPct ?? 0) >= 0 ? 'up' : 'down')}>{pctTxt(sum.totalPct)}</b><small>{tr('latent + réalisé, sur ce que tu as investi')}</small></div>
      </section>

      {sum.held != null && (
        <p className="pf-held small">
          {tr('Ton argent est placé depuis {d} en moyenne.', { d: since(sum.held, tr) })}
          {sum.annual != null && <> {tr('Ça fait')} <b className={sum.annual >= 0 ? 'up' : 'down'}>{tr('{p} par an', { p: pctTxt(sum.annual) })}</b>.</>}
          {sum.dated < sum.pos.length && <> <Link to="/investir/positions?voir=nondate" className="link">{tr(sum.pos.length - sum.dated > 1 ? '{n} dates d’achat à noter' : '{n} date d’achat à noter', { n: sum.pos.length - sum.dated })}</Link></>}
        </p>
      )}

      {sum.missing > 0 && (
        <Link to="/investir/positions?voir=sans" className="pf-missing">
          <b>{tr(sum.missing > 1 ? '{n} objets sans prix d’achat' : '{n} objet sans prix d’achat', { n: sum.missing })}</b>
          <span className="muted small">{tr('Note ce que tu as payé pour que tes gains soient justes.')}</span>
          <span className="link small">{tr('Compléter')}</span>
        </Link>
      )}

      <div className="pf-two">
        <section className="stack">
          <div className="sec-h"><h2>{tr('Répartition')}</h2></div>
          <div className="box stack" style={{ gap: 14 }}>
            <Bars rows={sum.byKind.filter(x => x.v > 0).map(x => ({ label: tr(KIND_LABEL[x.k]), v: x.v }))} total={total} />
            <hr className="sep" />
            <Bars rows={sum.byGame.map(x => ({ label: x.g.name, v: x.v, to: `/investir/positions?jeu=${x.g.id}` }))} total={total} />
          </div>
        </section>
        <section className="stack">
          <div className="sec-h"><h2>{tr('Plus grosses positions')}</h2><Link to="/investir/positions">{tr('Tout voir')}</Link></div>
          <div className="box pf-list">
            {top.map(p => <Row key={p.id} p={p} right={<><b className="num">{fmt(p.value)}</b><small className="muted">{(total ? (p.value / total) * 100 : 0).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %</small></>} />)}
            {topShare >= 60 && sum.pos.length > 5 && <p className="tiny muted">{tr('Tes 5 plus grosses positions font {p} % de ton portefeuille : s’il y en a une qui baisse, tout baisse.', { p: Math.round(topShare) })}</p>}
          </div>
        </section>
      </div>

      <VsMarket />

      {(ups.length > 0 || downs.length > 0) && (
        <div className="pf-two">
          <Movers title="Ça monte (30 jours)" list={ups} />
          <Movers title="Ça baisse (30 jours)" list={downs} />
        </div>
      )}

      {(winners.length > 0 || losers.length > 0) && (
        <div className="pf-two">
          <section className="stack">
            <div className="sec-h"><h2>{tr('Mes meilleurs placements')}</h2></div>
            <div className="box pf-list">{winners.length ? winners.map(p => <Row key={p.id} p={p} right={<><b className="num up">{money(p.gain!)}</b><small className="up">{pctTxt(p.pct)}</small></>} />) : <p className="muted small">{tr('Rien en plus-value pour l’instant.')}</p>}</div>
          </section>
          <section className="stack">
            <div className="sec-h"><h2>{tr('Mes moins bons placements')}</h2></div>
            <div className="box pf-list">{losers.length ? losers.map(p => <Row key={p.id} p={p} right={<><b className="num down">{money(p.gain!)}</b><small className="down">{pctTxt(p.pct)}</small></>} />) : <p className="muted small">{tr('Aucun placement en perte.')}</p>}</div>
          </section>
        </div>
      )}

      <nav className="pf-go">
        <Link to="/investir/positions"><b>{tr('Positions')}</b><span className="muted small">{tr('Chaque carte et chaque objet, ligne par ligne')}</span></Link>
        <Link to="/investir/scelle"><b>{tr('Scellé')}</b><span className="muted small">{tr('Boosters, displays, coffrets')}</span></Link>
        <Link to="/investir/journal"><b>{tr('Achats et ventes')}</b><span className="muted small">{tr('Tout ce que tu as acheté et vendu, mois par mois')}</span></Link>
        <Link to="/boutique"><b>{tr('Marché')}</b><span className="muted small">{tr('Les prix et les tendances de chaque jeu')}</span></Link>
      </nav>
    </div>
  )
}

function Bars({ rows, total }: { rows: { label: string; v: number; to?: string }[]; total: number }) {
  return (
    <div className="pf-bars">
      {rows.map(r => {
        const pc = total ? (r.v / total) * 100 : 0
        const inner = <><span className="ellipsis">{r.label}</span><i><u style={{ width: pc + '%' }} /></i><b className="num">{fmt(r.v)}</b><small className="muted">{pc.toLocaleString('fr-FR', { maximumFractionDigits: pc < 10 ? 1 : 0 })} %</small></>
        return r.to ? <Link key={r.label} to={r.to}>{inner}</Link> : <div key={r.label}>{inner}</div>
      })}
    </div>
  )
}

function Row({ p, right }: { p: Position; right: React.ReactNode }) {
  return (
    <Link to={posUrl(p)} className="pf-row">
      <span className="pf-pic"><PosPic p={p} /></span>
      <span className="pf-txt"><b className="ellipsis">{p.qty > 1 ? `${p.qty} × ` : ''}{p.name}</b><small className="ellipsis muted">{p.owned?.grade ? `${p.owned.grade.by} ${p.owned.grade.g}, ` : ''}{p.sub}</small></span>
      <span className="pf-val">{right}</span>
    </Link>
  )
}

function Movers({ title, list }: { title: string; list: Position[] }) {
  return (
    <section className="stack">
      <div className="sec-h"><h2>{tr(title)}</h2></div>
      <div className="box pf-list">
        {list.length ? list.map(p => <Row key={p.id} p={p} right={<><b className="num">{fmt(p.unit)}</b><small className={p.ch30! >= 0 ? 'up' : 'down'}>{pctTxt(p.ch30)}</small></>} />) : <p className="muted small">{tr('Rien de notable.')}</p>}
      </div>
    </section>
  )
}

function Empty() {
  return (
    <div className="stack fade-in inv" style={{ gap: 18 }}>
      <section className="pf-hero stack" style={{ gap: 10 }}>
        <span className="kicker">{tr('Valeur du portefeuille')}</span>
        <b className="num value-big">{fmt(0)}</b>
        <p className="muted" style={{ maxWidth: 520 }}>{tr('Ici, tes cartes et ton scellé sont suivis comme un vrai portefeuille : ce que tu as payé, ce que ça vaut, ce que tu as gagné en vendant.')}</p>
        <div className="row wrap" style={{ gap: 10 }}>
          <Link to="/ajouter" className="btn primary">{tr('Ajouter une carte')}</Link>
          <Link to="/investir/scelle" className="btn">{tr('Ajouter du scellé')}</Link>
        </div>
      </section>
    </div>
  )
}
