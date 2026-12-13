import { t as tr } from '../lib/i18n'
import type { MarketFigs } from '../lib/games'
import { fmt, USD_TO_EUR } from '../lib/store'
import type { Price } from '../lib/types'
import { SourceLogo } from './Logos'
import { Chg } from './Trade'

const pct = (a?: number | null, b?: number | null) => (a != null && b ? ((a - b) / b) * 100 : null)
const ok = (v?: number | null): v is number => v != null && v > 0

/**
 * Le marché de la carte en un coup d'œil, avec les chiffres qu'on reçoit déjà :
 * la variation sur 7 et 30 jours, le sens du prix, s'il bouge beaucoup,
 * la fourchette (du moins cher au prix moyen) et le site le moins cher.
 */
export function CardMarket({ price, market, buy }: { price: Price; market?: MarketFigs; buy?: number | null }) {
  const v = price.value
  if (v == null) return null
  const eur = price.currency === 'EUR'
  const ch7 = pct(v, price.avg7), ch30 = pct(v, price.avg30)

  // Le sens : prix du jour face à la moyenne du mois
  const dir = ch30 == null ? null : ch30 > 8 ? 'up' : ch30 < -8 ? 'down' : 'flat'
  const dirTxt = dir === 'up' ? tr('En hausse') : dir === 'down' ? tr('En baisse') : tr('Stable')

  // L'agitation : l'écart entre les moyennes (hier, 7 jours, 30 jours, aujourd'hui)
  const pts = [price.avg1, price.avg7, price.avg30, v].filter(ok)
  const mean = pts.reduce((a, b) => a + b, 0) / (pts.length || 1)
  const spread = pts.length >= 3 ? (Math.max(...pts) - Math.min(...pts)) / mean : null
  const agit = spread == null ? null : Math.min(1, spread / .8)
  const agitTxt = spread == null ? '' : spread < .15 ? tr('Prix stable') : spread < .4 ? tr('Prix qui bouge un peu') : tr('Prix qui bouge beaucoup')

  // La fourchette, en euros : chaque repère sur une même barre
  const m = market ?? {}
  const marks: { k: string; label: string; v: number; cls: string }[] = []
  if (eur) {
    if (ok(m.cmLow)) marks.push({ k: 'low', label: tr('Le moins cher'), v: m.cmLow, cls: 'low' })
    if (ok(m.cmAvg)) marks.push({ k: 'avg', label: tr('Moyenne des ventes'), v: m.cmAvg, cls: 'avg' })
    marks.push({ k: 'now', label: tr('Tendance'), v, cls: 'now' })
    if (ok(m.tpMarket)) marks.push({ k: 'tp', label: 'TCGplayer', v: m.tpMarket * USD_TO_EUR, cls: 'tp' })
    if (ok(buy)) marks.push({ k: 'buy', label: tr('Ton achat'), v: buy, cls: 'buy' })
  }
  const lo = marks.length ? Math.min(...marks.map(x => x.v)) : 0
  const hi = marks.length ? Math.max(...marks.map(x => x.v)) : 0
  const span = hi - lo || 1
  const at = (x: number) => 4 + ((x - lo) / span) * 92

  // Le site le moins cher pour l'acheter
  const tpEur = ok(m.tpMarket) ? m.tpMarket * USD_TO_EUR : null
  const cmEur = eur ? (m.cmTrend ?? v) : null
  const gap = cmEur && tpEur ? ((tpEur - cmEur) / Math.max(cmEur, tpEur)) * 100 : null
  const cheaper = gap == null || Math.abs(gap) < 3 ? null : gap > 0 ? 'cardmarket' : 'tcgplayer'

  return (
    <section className="cm" aria-label={tr('Le marché de cette carte')}>
      <div className="cm-kpis">
        <div className="cm-kpi">
          <span>{tr('Sur 7 jours')}</span>
          <Chg v={ch7} />
        </div>
        <div className="cm-kpi">
          <span>{tr('Sur 30 jours')}</span>
          <Chg v={ch30} />
        </div>
        {dir && (
          <div className={'cm-kpi cm-dir ' + dir}>
            <span>{tr('Le prix est')}</span>
            <b>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                {dir === 'up' ? <path d="M4 16l6-6 4 4 6-7M14 7h6v6" /> : dir === 'down' ? <path d="M4 8l6 6 4-4 6 7M14 17h6v-6" /> : <path d="M4 12h16" />}
              </svg>
              {dirTxt}
            </b>
          </div>
        )}
        {ok(price.avg1) && (
          <div className="cm-kpi">
            <span>{tr('Ventes d’hier')}</span>
            <b className="num">{fmt(price.avg1, price.currency)}</b>
          </div>
        )}
      </div>

      {agit != null && (
        <div className="cm-agit">
          <div className="row between"><span className="small"><b>{agitTxt}</b></span><span className="muted tiny">{spread! < .15 ? tr('les ventes se font toutes à peu près au même prix') : tr('selon les jours, le prix peut changer de {n} %', { n: Math.round(spread! * 100) })}</span></div>
          <div className="cm-gauge" role="img" aria-label={agitTxt}><i style={{ left: `${(agit * 100).toFixed(1)}%` }} /></div>
          <div className="row between muted tiny"><span>{tr('Stable')}</span><span>{tr('Bouge beaucoup')}</span></div>
        </div>
      )}

      {marks.length >= 3 && (
        <div className="cm-range">
          <h3 className="small">{tr('Du moins cher au plus cher')}</h3>
          <div className="cm-bar">
            <span className="cm-fill" style={{ left: `${at(lo)}%`, right: `${100 - at(hi)}%` }} />
            {marks.map(x => (
              <span key={x.k} className={'cm-pin ' + x.cls} style={{ left: `${at(x.v)}%` }} title={`${x.label} : ${fmt(x.v)}`} />
            ))}
          </div>
          <ul className="cm-legend">
            {[...marks].sort((a, b) => a.v - b.v).map(x => (
              <li key={x.k}><i className={x.cls} /><span>{x.label}</span><b className="num">{fmt(x.v)}</b></li>
            ))}
          </ul>
        </div>
      )}

      {cheaper && cmEur && tpEur && (
        <div className="cm-best">
          <SourceLogo id={cheaper} />
          <p className="small">
            {tr('Moins chère de {n} % sur ce site', { n: Math.round(Math.abs(gap!)) })}
            <span className="muted"> {cheaper === 'cardmarket' ? fmt(cmEur) : fmt(tpEur)} {tr('contre')} {cheaper === 'cardmarket' ? fmt(tpEur) : fmt(cmEur)}{cheaper === 'tcgplayer' ? ' ' + tr('(hors frais d’envoi depuis les États-Unis)') : ''}</span>
          </p>
        </div>
      )}
    </section>
  )
}
