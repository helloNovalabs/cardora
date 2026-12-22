import { t as tr } from '../lib/i18n'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { fmt, useCollection } from '../lib/store'
import { paidAt, pctTxt, perf, since, summary, type Position } from '../lib/portfolio'
import { portfolio30 } from '../lib/investPlus'
import { useMarketIndex } from '../components/Market'
import { Hero, ObjTile, Origin, Pills, splitOf, Star, TopHeld, money, tone, type Range } from '../components/Money'
import { Groups, SellAll, SellNow } from '../components/InvestPlus'
import { Later } from '../components/Later'

const RANGES: [string, string, number | null][] = [['7', 'en une semaine', 7], ['30', 'en un mois', 30], ['90', 'en trois mois', 90], ['365', 'en un an', 365], ['all', 'depuis le début', null]]
type By = 'mois' | 'achat'

export default function Invest() {
  const s = useCollection()
  const sum = useMemo(() => summary(s), [s])
  const ranges: Range[] = useMemo(() => RANGES.map(([k, label, d]) => { const r = perf(s, sum.pos, d); return { k, label, ch: r?.ch ?? null, pct: r?.pct ?? null } }).filter(r => r.ch != null), [s, sum])
  const [want, setRange] = useState('90')
  // Une période plus longue que l'historique n'existe pas encore : on montre tout
  const range = ranges.some(r => r.k === want) ? want : 'all'
  const [wall, setWall] = useState<By>('mois')

  const days = useMemo(() => {
    const n = RANGES.find(r => r[0] === range)?.[2], from = n ? new Date(Date.now() - n * 864e5).toLocaleDateString('sv-SE') : ''
    const today = new Date().toLocaleDateString('sv-SE')
    const l = (s.history ?? []).filter(h => h.d >= from && h.d < today).map(h => ({ d: h.d, v: h.v, paid: paidAt(s, sum.pos, h.d) }))
    return l.length ? [...l, { d: today, v: sum.value, paid: sum.cost }] : []
  }, [s, sum, range])

  if (!sum.pos.length) return <Empty />
  const top = [...sum.pos].filter(p => p.card?.image).sort((a, b) => (b.unit ?? 0) - (a.unit ?? 0)).slice(0, 3)
  // « Par an » n'a de sens qu'après un an : sur trois mois, le chiffre serait énorme et faux
  const yearly = (sum.held ?? 0) >= 365 ? sum.annual : null
  const nSales = (s.sales ?? []).length

  return (
    <div className="iv">
      <Hero total={sum.value} days={days} ranges={ranges} range={range} setRange={setRange} top={top} />

      <div className={'iv-duo' + (nSales || sum.totalPct != null ? '' : ' one')}>
        <Origin s={splitOf(sum.pos)} title={<h2>{tr('De quoi est faite cette valeur')}</h2>} />
        <div className="iv-side">
          <Link to="/investir/journal" className="iv-fact">
            <span>{tr('Gagné en vendant')}</span>
            <b className={nSales ? tone(sum.realized) : ''}>{nSales ? money(sum.realized) : fmt(0)}</b>
            <small>{nSales ? tr(nSales > 1 ? '{n} ventes, frais déduits' : '1 vente, frais déduits', { n: nSales }) : tr('Aucune vente notée')}</small>
          </Link>
          {sum.totalPct != null && (
            <div className="iv-fact">
              <span>{tr(yearly != null ? 'Rendement par an' : 'Rendement')}</span>
              <b className={tone(yearly ?? sum.totalPct)}>{pctTxt(yearly ?? sum.totalPct)}</b>
              <small>{sum.held != null ? tr('ton argent est placé depuis {d}', { d: since(sum.held, tr) }) : tr('ventes comprises')}</small>
            </div>
          )}
        </div>
      </div>

      {sum.pos.filter(p => p.value > 0).length >= 3 && (
        <section className="iv-sec">
          <header><div><h2>{tr('Où est ton argent')}</h2><p>{tr('Tes six plus grosses lignes et leur part du total.')}</p></div>
            <Pills label={tr('Variation')} value={wall} onChange={setWall} options={[['mois', tr('Ce mois-ci')], ['achat', tr('Depuis l’achat')]]} /></header>
          <TopHeld list={sum.pos} by={wall} />
        </section>
      )}

      <Ranking pos={sum.pos} />
      <Groups pos={sum.pos} />
      <Later h={360}><Versus pos={sum.pos} /></Later>
      <SellNow pos={sum.pos} />
      <SellAll pos={sum.pos} />
    </div>
  )
}

const TOPS: [string, string, By, 1 | -1][] = [['hausse', 'En hausse', 'mois', 1], ['baisse', 'En baisse', 'mois', -1], ['bons', 'Meilleurs achats', 'achat', 1], ['moins', 'Achats en perte', 'achat', -1]]
/** Les classements : une carte vedette et les quatre suivantes. */
function Ranking({ pos }: { pos: Position[] }) {
  const lists = useMemo(() => TOPS.map(([k, l, by, dir]) => {
    // En euros : une carte à 1 € qui prend 20 % ne passe pas devant un coffret qui prend 100 €
    const val = (p: Position) => { const e = by === 'achat' ? p.gain : p.ch30 == null || Math.abs(p.ch30) < 1 ? null : p.value - p.value / (1 + p.ch30 / 100); return e != null && Math.abs(e) >= .5 ? e : null }
    return { k, l, by, list: pos.filter(p => (val(p) ?? 0) * dir > 0).sort((a, b) => (val(b)! - val(a)!) * dir).slice(0, 5) }
  }).filter(x => x.list.length), [pos])
  const [k, setK] = useState('hausse')
  const cur = lists.find(x => x.k === k) ?? lists[0]
  if (!cur) return null
  const [first, ...others] = cur.list
  // Deux ou quatre à côté de la vedette : jamais de trou dans la grille
  const rest = others.length === 3 ? others.slice(0, 2) : others
  return (
    <section className="iv-sec">
      <header><h2>{tr('Le classement de tes cartes')}</h2><Pills label={tr('Classement')} value={cur.k} onChange={setK} options={lists.map(x => [x.k, tr(x.l)])} /></header>
      <div className={'iv-rank n' + rest.length}>
        <Star p={first} by={cur.by} />
        {rest.length > 0 && <div className="iv-rank-rest">{rest.map(p => <ObjTile key={p.id} p={p} by={cur.by} />)}</div>}
      </div>
    </section>
  )
}

/** Mes cartes et le marché, sur 30 jours : deux barres qui partent du même zéro. */
function Versus({ pos }: { pos: Position[] }) {
  const idx = useMarketIndex(), mine = useMemo(() => portfolio30(pos), [pos])
  if (mine.ch30 == null || idx == null) return null
  const gap = mine.ch30 - idx.avg30, max = Math.max(Math.abs(mine.ch30), Math.abs(idx.avg30), 1)
  const p = Math.abs(gap).toLocaleString('fr-FR', { maximumFractionDigits: 1 })
  return (
    <section className="iv-panel iv-vs">
      <div>
        <h2>{tr(Math.abs(gap) < .5 ? 'Tu suis le marché ce mois-ci' : gap > 0 ? 'Tu fais mieux que le marché ce mois-ci' : 'Le marché fait mieux que toi ce mois-ci')}</h2>
        <p>{Math.abs(gap) >= .5 && <>{tr('{p} points d’écart.', { p })} </>}{tr('Le marché : les cartes rares des dernières extensions Pokémon.')}{mine.share < 95 && <> {tr('Calculé sur {p} % de ton portefeuille.', { p: Math.round(mine.share) })}</>}</p>
      </div>
      <div className="iv-vs-bars">
        {([['Tes cartes', mine.ch30, 'vs-me'], ['Le marché', idx.avg30, 'vs-mk']] as const).map(([l, v, c]) => (
          <div key={c} className={c}><span>{tr(l)}</span><span className="iv-vs-t"><i className={v < 0 ? 'neg' : ''} style={{ width: `${(Math.abs(v) / max) * 50}%` }} /></span><b className={tone(v)}>{pctTxt(v)}</b></div>
        ))}
      </div>
    </section>
  )
}

function Empty() {
  return (
    <div className="iv">
      <section className="iv-hero">
        <h1>{tr('Mon portefeuille')}</h1>
        <b className="iv-total">{fmt(0)}</b>
        <p className="iv-hero-sub">{tr('Ajoute tes cartes et ton scellé : tu verras ici ce que tu as payé, ce que ça vaut et ce que tu as gagné.')}</p>
        <div className="iv-hero-act"><Link to="/ajouter" className="btn primary">{tr('Ajouter une carte')}</Link><Link to="/investir/scelle" className="btn">{tr('Ajouter du scellé')}</Link></div>
      </section>
    </div>
  )
}
