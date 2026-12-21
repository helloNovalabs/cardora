import { t as tr } from '../lib/i18n'
import { priceVerdict } from '../lib/priceVerdict'
import { fmt } from '../lib/store'
import type { Price } from '../lib/types'

/** Jauge « Bon prix ? » : trois zones (bon, moyen, cher) et un repère pour le prix du jour. */
export function PriceVerdict({ price }: { price: Price | null | undefined }) {
  const v = priceVerdict(price)
  if (!v) return null
  // −24 % tout à gauche, +24 % tout à droite : les seuils de 8 % tombent sur les limites des zones
  const at = Math.max(3, Math.min(97, 50 + (v.gap / 24) * 50))
  const txt = v.level === 'bon'
    ? tr('Bon moment : {n} % sous la moyenne du mois', { n: Math.abs(v.gap) })
    : v.level === 'cher'
      ? tr('Plus cher que d’habitude : {n} % au-dessus de la moyenne du mois', { n: v.gap })
      : tr('Dans la moyenne du mois')
  return (
    <section className={'pv ' + v.level} aria-label={tr('Bon prix ?')}>
      <div className="row between">
        <b>{tr('Bon prix ?')}</b>
        <span className="muted tiny">{tr('Moyenne du mois')} <b className="num">{fmt(v.avg30)}</b></span>
      </div>
      <div className="pv-bar" role="img" aria-label={txt}>
        <span className="pv-z bon" /><span className="pv-z moyen" /><span className="pv-z cher" />
        <i style={{ left: `${at.toFixed(1)}%` }} />
      </div>
      <div className="pv-l" aria-hidden><span>{tr('Bon')}</span><span>{tr('Moyen')}</span><span>{tr('Cher')}</span></div>
      <p className="pv-txt">{txt}</p>
      {v.low != null && <p className="muted tiny">{tr('Le moins cher vu : {v}', { v: fmt(v.low) })}</p>}
    </section>
  )
}

/** La jauge en petit, pour une liste de cartes : la couleur et le mot. */
export function VerdictPill({ price }: { price: Price | null | undefined }) {
  const v = priceVerdict(price)
  if (!v) return null
  const word = v.level === 'bon' ? tr('Bon prix') : v.level === 'cher' ? tr('Cher') : tr('Prix moyen')
  const why = v.level === 'moyen' ? tr('Dans la moyenne du mois') : tr('{n} % par rapport à la moyenne du mois', { n: (v.gap > 0 ? '+' : '') + v.gap })
  return <span className={'pv-pill ' + v.level} title={why}>{word}</span>
}
