import { Link } from 'react-router-dom'
import '../formules.css'
import { offerPrice, party } from '../lib/fete'
import { getAppLang, t as tr } from '../lib/i18n'
import { tierIn, usePlus } from '../lib/plus'
import { PRICE, TIER_NAME, type Tier } from '../lib/plusInfo'
import { useAccount } from '../lib/sync'

const eur = (c: number) => (c / 100).toLocaleString(getAppLang(), { style: 'currency', currency: 'EUR' })

/** Les trois formules en une ligne, visibles même tant que les paiements ne sont pas ouverts. */
export function PlansStrip() {
  const data = usePlus(useAccount().email), mine = data?.plus ? tierIn(data) : null, deal = !mine && party() != null
  return (
    <section className="stack ps-f" style={{ gap: 10 }}>
      <div className="sec-h"><h2>{tr('Les formules')}</h2><Link to="/formules">{mine ? tr('Mon abonnement') : tr('Comparer')}</Link></div>
      <div className="ps-f-in">
        {(['free', 'plus', 'ultra'] as Tier[]).map(k => (
          <Link key={k} to={'/formules?f=' + k} className={k + (mine === k ? ' on' : '')}><b>{tr(TIER_NAME[k])}</b><strong className="num">{k === 'free' ? '0 €' : eur(PRICE[k])}</strong><small>{k === 'free' ? tr('pour commencer') : deal ? tr('1er mois {p}', { p: eur(offerPrice(k)) }) : tr('par mois')}</small></Link>))}
      </div>
    </section>
  )
}
