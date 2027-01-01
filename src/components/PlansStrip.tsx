import { Link } from 'react-router-dom'
import '../formules.css'
import { offerPrice, party } from '../lib/fete'
import { getAppLang, t as tr } from '../lib/i18n'
import { tierIn, usePlus } from '../lib/plus'
import { PRICE, RIGHTS, TIER_NAME, type Tier } from '../lib/plusInfo'
import { useAccount } from '../lib/sync'

const eur = (c: number) => (c / 100).toLocaleString(getAppLang(), { style: 'currency', currency: 'EUR' })

/** Les trois formules, une ligne chacune, visibles même tant que les paiements ne sont pas ouverts. */
export function PlansStrip() {
  const data = usePlus(useAccount().email), mine = data?.plus ? tierIn(data) : null, deal = !mine && party() != null
  const what: Record<Tier, string> = { free: tr('Toutes tes cartes et leur prix du jour'), plus: tr('{n} scans par IA par mois', { n: RIGHTS.plus.reads }), ultra: tr('Scans, pages et alertes illimités') }
  return (
    <section className="ps-f">
      <header><h2>{tr('Abonnement')}</h2><Link to="/formules" className="link">{mine ? tr('Mon abonnement') : tr('Comparer')}</Link></header>
      <ul>
        {(['free', 'plus', 'ultra'] as Tier[]).map(k => (
          <li key={k}><Link to={'/formules?f=' + k}>
            <span><b>{tr(TIER_NAME[k])}{mine === k && <em>{tr('Ta formule')}</em>}</b><small>{what[k]}</small></span>
            <span className="ps-f-p"><b className="num">{k === 'free' ? '0 €' : eur(PRICE[k])}</b>{k !== 'free' && <small>{deal ? tr('1er mois {p}', { p: eur(offerPrice(k)) }) : tr('par mois')}</small>}</span>
          </Link></li>))}
      </ul>
    </section>
  )
}
