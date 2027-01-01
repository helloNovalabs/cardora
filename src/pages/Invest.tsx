import { t as tr } from '../lib/i18n'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { fmt, useCollection } from '../lib/store'
import { paidAt, pctTxt, perf, since, summary, type Position } from '../lib/portfolio'
import { portfolio30 } from '../lib/investPlus'
import { useMarketIndex } from '../components/Market'
import { Hero, money, tone, type Range } from '../components/Money'
import { Quotes, Watch } from '../components/Quotes'
import { Groups, SellAll, SellNow } from '../components/InvestPlus'
import { Later } from '../components/Later'
import { FirstCard } from '../components/FirstCard'
import { IBox, ICards, IChevron } from '../components/Icons'
import { usePhone } from '../lib/usePhone'

const RANGES: [string, string, number | null][] = [['7', 'en une semaine', 7], ['30', 'en un mois', 30], ['90', 'en trois mois', 90], ['365', 'en un an', 365], ['all', 'depuis le début', null]]

export default function Invest() {
  const s = useCollection(), phone = usePhone()
  const sum = useMemo(() => summary(s), [s])
  const ranges: Range[] = useMemo(() => RANGES.map(([k, label, d]) => { const r = perf(s, sum.pos, d); return { k, label, ch: r?.ch ?? null, pct: r?.pct ?? null } }).filter(r => r.ch != null), [s, sum])
  const [want, setRange] = useState('90')
  // Une période plus longue que l'historique n'existe pas encore : on montre tout
  const range = ranges.some(r => r.k === want) ? want : 'all'

  const days = useMemo(() => {
    const n = RANGES.find(r => r[0] === range)?.[2], from = n ? new Date(Date.now() - n * 864e5).toLocaleDateString('sv-SE') : ''
    const today = new Date().toLocaleDateString('sv-SE')
    const l = (s.history ?? []).filter(h => h.d >= from && h.d < today).map(h => ({ d: h.d, v: h.v, paid: paidAt(s, sum.pos, h.d) }))
    return l.length ? [...l, { d: today, v: sum.value, paid: sum.cost }] : []
  }, [s, sum, range])

  if (!sum.pos.length) return <Empty />
  const yearly = (sum.held ?? 0) >= 365 ? sum.annual : null, back = yearly ?? sum.totalPct
  const nSales = (s.sales ?? []).length

  return (
    <div className="iv">
      <div className="iv-desk">
        <div className="iv-main">
          <Hero total={sum.value} days={days} ranges={ranges} range={range} setRange={setRange} noBuy={!sum.cost} />
          {phone && (
            <nav className="ph-links" aria-label={tr('Mes objets')}>
              <Link to="/investir/positions" className="ln"><ICards /><span>{tr('Mes prix payés et mes gains')}<small>{tr('Liste de vente, export Excel')}</small></span><IChevron /></Link>
              {!!s.sealed?.length && <Link to="/investir/scelle" className="ln"><IBox /><span>{tr('Ce que rapporte mon scellé')}</span><IChevron /></Link>}
            </nav>
          )}
          <Quotes pos={sum.pos} />
        </div>
        <aside className="iv-aside">
          {(sum.cost > 0 || nSales > 0) && <section className="iv-panel iv-bilan">
            <h2>{tr('Mon bilan')}</h2>
            <dl>
              {sum.cost > 0 && <div><dt>{tr('Payé')}</dt><dd>{fmt(sum.cost)}</dd></div>}
              {sum.cost > 0 && <div><dt>{tr(sum.latent >= 0 ? 'Gagné à ce jour' : 'Perdu à ce jour')}</dt><dd className={tone(sum.latent)}>{money(sum.latent)}</dd></div>}
              {nSales > 0 && <div><dt>{tr('Déjà gagné en vendant')}</dt><dd className={tone(sum.realized)}>{money(sum.realized)}</dd></div>}
              {back != null && <div><dt>{tr(yearly != null ? 'Rendement par an' : 'Rendement')}{sum.held != null && <small>{tr('ton argent est placé depuis {d}', { d: since(sum.held, tr) })}</small>}</dt><dd className={tone(back)}>{pctTxt(back)}</dd></div>}
            </dl>
            {sum.missing > 0 && sum.cost > 0 && <Link to="/investir/positions?voir=sans" className="btn">{tr(sum.missing > 1 ? 'Noter {n} prix manquants' : 'Noter le prix manquant', { n: sum.missing })}</Link>}
          </section>}
          <Watch />
        </aside>
      </div>

      <Groups pos={sum.pos} />
      <Later h={1}><Versus pos={sum.pos} /></Later>
      <SellNow pos={sum.pos} />
      <SellAll pos={sum.pos} />
    </div>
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
      <h1>{tr('Mon portefeuille')}</h1>
      <FirstCard show="money" />
    </div>
  )
}
