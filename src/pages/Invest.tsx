import { t as tr } from '../lib/i18n'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Seg } from '../components/Visuals'
import { tcgSealedPrice } from '../lib/tcg'
import { fmt, getState, saveSealed, toEur, useCollection } from '../lib/store'
import { pctTxt, perf, signed, since, summary, type Position } from '../lib/portfolio'
import { CardFace } from '../components/CardFace'
import { gameName } from '../lib/games'
import { BestWorstSets, PortfolioVsMarket, Returns, SellAll, SellNow } from '../components/InvestPlus'
import { Chg, Donut, Heatmap, TradeHero, TradeRow } from '../components/Trade'
import { SealedPic } from '../components/Marks'

const money = (n: number) => signed(n, fmt)
const PERIODS: [string, string, number | null][] = [['1', 'Hier', 1], ['7', '7 jours', 7], ['30', '30 jours', 30], ['365', '1 an', 365], ['all', 'Depuis le début', null]]

/** Petite image d'une ligne du portefeuille : la carte, ou le dessin du produit scellé. */
export function PosPic({ p }: { p: Position }) {
  if (p.card) return <CardFace card={p.card} />
  const x = p.sealed!
  return <SealedPic x={x} size={44} label={x.setName ?? gameName(x.game)} />
}

export default function Invest() {
  const s = useCollection()
  const sum = useMemo(() => summary(s), [s])
  const [range, setRange] = useState<string>('90')
  const [params, setParams] = useSearchParams()
  const view = (['placements', 'bouge', 'repartition', 'vendre'] as const).find(v => v === params.get('vue')) ?? 'placements'
  const setView = (v: string) => { const p = new URLSearchParams(params); if (v === 'placements') p.delete('vue'); else p.set('vue', v); setParams(p, { replace: true }) }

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

  const notDated = sum.pos.length - sum.dated
  return (
    <div className="stack fade-in inv pf" style={{ gap: 26 }}>
      <TradeHero
        label={tr('Valeur du portefeuille')}
        points={shown}
        total={total}
        range={range}
        setRange={setRange}
        ranges={[['7', '1S'], ['30', '1M'], ['90', '3M'], ['365', '1A'], ['all', tr('Tout')]]}
        foot={
          <div className="tr-perf">
            {PERIODS.map(([k, label, days]) => {
              const r = perf(hist, total, days)
              return (
                <div key={k}>
                  <span>{tr(label)}</span>
                  <b className={'num ' + (r == null ? '' : r.ch >= 0 ? 'up' : 'down')}>{r == null ? '—' : money(r.ch)}</b>
                  {r?.pct != null ? <Chg v={r.pct} /> : <small>&nbsp;</small>}
                </div>
              )
            })}
          </div>
        }
      />
      {shown.length < 2 && <p className="muted tiny" style={{ marginTop: -14 }}>{tr('Cardora note la valeur chaque jour où tu ouvres l’appli : la courbe se remplit avec le temps.')}</p>}

      <section className="pf-bilan" aria-label={tr('Bilan')}>
        <dl>
          <div><dt>{tr('Investi')}</dt><dd className="num">{sum.cost > 0 ? fmt(sum.cost) : '—'}</dd><small>{tr('ce que tu as payé pour ce que tu as encore')}</small></div>
          <div><dt>{tr('Plus-value latente')}</dt><dd className={'num ' + (sum.latent >= 0 ? 'up' : 'down')}>{sum.cost > 0 ? money(sum.latent) : '—'}</dd><small>{tr('si tu vendais tout au prix du jour')}</small></div>
          <div><dt>{tr('Bénéfice réalisé')}</dt><dd className={'num ' + (sum.realized >= 0 ? 'up' : 'down')}>{(s.sales ?? []).length ? money(sum.realized) : '—'}</dd><small>{tr('avec tes ventes, frais déduits')}</small></div>
          <div><dt>{tr('Rendement total')}</dt><dd className={'num ' + ((sum.totalPct ?? 0) >= 0 ? 'up' : 'down')}>{pctTxt(sum.totalPct)}</dd><small>{sum.held != null && sum.annual != null ? tr('placé depuis {d}, {p} par an', { d: since(sum.held, tr), p: pctTxt(sum.annual) }) : tr('latent + réalisé, sur ce que tu as investi')}</small></div>
        </dl>
        {(sum.missing > 0 || notDated > 0) && (
          <p className="pf-todo">
            <span>{[sum.missing > 0 && tr(sum.missing > 1 ? '{n} objets sans prix d’achat' : '{n} objet sans prix d’achat', { n: sum.missing }), notDated > 0 && tr(notDated > 1 ? '{n} dates d’achat à noter' : '{n} date d’achat à noter', { n: notDated })].filter(Boolean).join(', ')}. {tr('Tes gains seront plus justes une fois notés.')}</span>
            <Link to={`/investir/positions?voir=${sum.missing > 0 ? 'sans' : 'nondate'}`} className="btn sm">{tr('Compléter')}</Link>
          </p>
        )}
      </section>

      <SellNow pos={sum.pos} quiet />

      <div className="pf-tabs">
        <Seg value={view} onChange={setView} options={[['placements', tr('Mes placements')], ['bouge', tr('Ce qui bouge')], ['repartition', tr('Répartition')], ['vendre', tr('Si je vends tout')]]} />
      </div>

      {view === 'placements' && <>
        <div className="pf-two">
          <section className="stack">
            <div className="sec-h"><h2>{tr('Mes meilleurs placements')}</h2></div>
            <div className="box tr-list">{winners.length ? winners.map(p => <TradeRow key={p.id} p={p} right={<><b className="num up">{money(p.gain!)}</b><Chg v={p.pct} /></>} />) : <p className="muted small">{tr('Rien en plus-value pour l’instant.')}</p>}</div>
          </section>
          <section className="stack">
            <div className="sec-h"><h2>{tr('Mes moins bons placements')}</h2></div>
            <div className="box tr-list">{losers.length ? losers.map(p => <TradeRow key={p.id} p={p} right={<><b className="num down">{money(p.gain!)}</b><Chg v={p.pct} /></>} />) : <p className="muted small">{tr('Aucun placement en perte.')}</p>}</div>
          </section>
        </div>
        <Returns pos={sum.pos} />
        <BestWorstSets pos={sum.pos} />
      </>}

      {view === 'bouge' && <>
        <div className="pf-two">
          <Movers title="Ça monte (30 jours)" list={ups} />
          <Movers title="Ça baisse (30 jours)" list={downs} />
        </div>
        <Heatmap list={sum.pos} total={total} />
        <PortfolioVsMarket pos={sum.pos} />
        <SellNow pos={sum.pos} />
      </>}

      {view === 'repartition' && (
        <div className="pf-two even">
          <section className="stack">
            <div className="sec-h"><h2>{tr('Par jeu')}</h2></div>
            <div className="box">
              <Donut title="par jeu" total={total} rows={[
                ...sum.byGame.map((x, i) => ({ label: x.g.name, game: x.g.id, v: x.v, color: `rgba(var(--ink), ${[1, .58, .34, .2, .12][Math.min(i, 4)]})`, to: `/investir/positions?jeu=${x.g.id}` })),
              ]} />
            </div>
          </section>
          <section className="stack">
            <div className="sec-h"><h2>{tr('Plus grosses positions')}</h2><Link to="/investir/positions">{tr('Tout voir')}</Link></div>
            <div className="box tr-list">
              {top.map(p => <TradeRow key={p.id} p={p} right={<><b className="num">{fmt(p.value)}</b><small className="muted">{(total ? (p.value / total) * 100 : 0).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %</small></>} />)}
              {topShare >= 60 && sum.pos.length > 5 && <p className="tiny muted">{tr('Tes 5 plus grosses positions font {p} % de ton portefeuille : s’il y en a une qui baisse, tout baisse.', { p: Math.round(topShare) })}</p>}
            </div>
          </section>
        </div>
      )}

      {view === 'vendre' && <SellAll pos={sum.pos} />}
    </div>
  )
}


function Movers({ title, list }: { title: string; list: Position[] }) {
  return (
    <section className="stack">
      <div className="sec-h"><h2>{tr(title)}</h2></div>
      <div className="box tr-list">
        {list.length ? list.map(p => <TradeRow key={p.id} p={p} />) : <p className="muted small">{tr('Rien de notable.')}</p>}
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
        <p className="muted" style={{ maxWidth: 520 }}>{tr('Ici, tes cartes et ton scellé sont suivis comme un portefeuille : ce que tu as payé, ce que ça vaut, ce que tu as gagné en vendant.')}</p>
        <div className="row wrap" style={{ gap: 10 }}>
          <Link to="/ajouter" className="btn primary">{tr('Ajouter une carte')}</Link>
          <Link to="/investir/scelle" className="btn">{tr('Ajouter du scellé')}</Link>
        </div>
      </section>
    </div>
  )
}
