import { t as tr } from '../lib/i18n'
import type { MarketFigs } from '../lib/games'
import { stock, type DayPt } from '../lib/stock'
import { fmt, USD_TO_EUR } from '../lib/store'
import type { Price } from '../lib/types'
import { Chg } from './Trade'

/** En-tête façon bourse : variations 1 j, 7 j, 30 j, 90 j, 1 an, plus haut et plus bas sur un an. */
export function StockHead({ pts, price, brief }: { pts: DayPt[] | null; price: Price; brief?: boolean }) {
  const s = stock(pts ?? [], price)
  const cells: [string, number | null][] = [['1 j', s.ch.d1], ['7 j', s.ch.d7], ['30 j', s.ch.d30], ['90 j', s.ch.d90], ['1 an', s.ch.y1]]
  const shown = cells.filter(([, v]) => v != null)
  if (!shown.length && s.high == null) return null
  // À côté du prix : une seule variation, la plus parlante (30 jours, sinon la plus longue connue)
  if (brief) {
    const one = shown.find(([l]) => l === '30 j') ?? shown[shown.length - 1]
    return one ? <span className="stk-one"><Chg v={one[1]} /> <span className="muted small">{tr('sur {d}', { d: tr(one[0]) })}</span></span> : null
  }
  return (
    <div className="stk" aria-label={tr('Variations du prix')}>
      {shown.map(([l, v]) => <div key={l} className="stk-c"><span>{tr(l)}</span><Chg v={v} /></div>)}
      {s.high != null && s.low != null && s.high !== s.low && (
        <>
          <div className="stk-c"><span>{tr('Plus haut 1 an')}</span><b className="num">{fmt(s.high, price.currency)}</b></div>
          <div className="stk-c"><span>{tr('Plus bas 1 an')}</span><b className="num">{fmt(s.low, price.currency)}</b></div>
        </>
      )}
    </div>
  )
}

/** Le prix sur chaque site, côte à côte (en euros, les dollars convertis). */
export function SiteTable({ price, market }: { price: Price; market?: MarketFigs }) {
  const m = market ?? {}
  const ok = (v?: number | null): v is number => v != null && v > 0
  const usd = (v?: number | null) => (ok(v) ? v * USD_TO_EUR : null)
  const eur = price.currency === 'EUR'
  const cm: [string, number | null][] = [[tr('Tendance'), m.cmTrend ?? (eur ? price.value : null)], [tr('Moyenne des ventes'), m.cmAvg ?? null], [tr('Le moins cher'), m.cmLow ?? (eur ? price.low ?? null : null)], [tr('Moyenne 30 jours'), m.cmAvg30 ?? (eur ? price.avg30 ?? null : null)]]
  const tp: [string, number | null][] = [[tr('Prix du marché'), usd(m.tpMarket) ?? (!eur ? usd(price.value) : null)], [tr('Le moins cher'), usd(m.tpLow) ?? (!eur ? usd(price.low) : null)], [tr('Prix moyen'), usd(m.tpMid)], [tr('Le plus cher'), usd(m.tpHigh)]]
  const has = (l: [string, number | null][]) => l.some(([, v]) => ok(v))
  if (!has(cm) && !has(tp)) return null
  const col = (name: string, l: [string, number | null][], note?: string) => has(l) && (
    <div className="sites-c">
      <b>{name}</b>{note && <small className="muted">{note}</small>}
      <dl>{l.filter(([, v]) => ok(v)).map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="num">{fmt(v)}</dd></div>)}</dl>
    </div>
  )
  return (
    <section className="sites" aria-label={tr('Le prix sur chaque site')}>
      <h3 className="small ph-title">{tr('Le prix sur chaque site')}</h3>
      {eur && price.source === 'Cardmarket' && <p className="muted tiny">{tr('Prix pour une carte en bon état : le chiffre du milieu chez Cardmarket (moyenne des ventes, 7 jours, 30 jours, tendance), pour qu’une vente bizarre ne le fausse pas.')}</p>}
      {!!price.k && <p className="muted tiny">{tr('Cette carte ancienne se vend souvent usée, ce qui fait baisser la moyenne Cardmarket. Le prix affiché est une estimation pour une carte en bon état : la moyenne entre Cardmarket et TCGplayer. Les moyennes 7 et 30 jours sont ajustées pareil. Une carte abîmée vaut moins.')}</p>}
      <div className="sites-g">
        {col('Cardmarket', cm, tr('Europe, en euros'))}
        {col('TCGplayer', tp, tr('États-Unis, converti en euros'))}
      </div>
    </section>
  )
}
