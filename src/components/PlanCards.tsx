import type { CSSProperties, ReactNode } from 'react'
import '../formules.css'
import { offerPrice } from '../lib/fete'
import { getAppLang, t as tr } from '../lib/i18n'
import { PRICE, RIGHTS, TIER_NAME, type Tier } from '../lib/plusInfo'
import { unitValue, useCollection } from '../lib/store'
import { usePhone } from '../lib/usePhone'
import { CardFace } from './CardFace'

export const TIERS: Tier[] = ['free', 'plus', 'ultra']
export const eur = (cents: number) => (cents / 100).toLocaleString(getAppLang(), { style: 'currency', currency: 'EUR' })
export const Yes = () => <svg className="fo-yes" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={tr('Oui')}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>

/** Les cartes montrées tant que la personne n'en a pas assez. */
const DEMO = ['sv/sv03.5/199', 'sv/sv08.5/156', 'sv/sv06.5/082', 'me/me01/161', 'sv/sv08.5/166'].map(p => `https://assets.tcgdex.net/fr/${p}/high.webp`)
/** Une carte, puis trois, puis cinq : on voit la formule grandir. Ce sont les plus belles cartes de la personne. */
function Hand({ n }: { n: number }) {
  const own = Object.values(useCollection().owned).filter(o => o.card.image).sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)).slice(0, 5)
  return <div className="fo-hand" aria-hidden>{Array.from({ length: n }, (_, i) => <span key={i} style={{ '--i': i - (n - 1) / 2 } as CSSProperties}>{own.length === 5 ? <CardFace card={own[i].card} /> : <img src={DEMO[i]} alt="" draggable={false} />}</span>)}</div>
}

/** Ce que chaque formule ajoute à celle d'avant */
const n = (k: 'reads' | 'pages' | 'alerts', x: Tier) => RIGHTS[x][k]
const points = (): Record<Tier, string[]> => ({
  free: [tr('Toutes tes cartes et leur prix du jour'), tr('Reconnaître une carte à son image, sans limite'), tr('{n} scans par IA par mois', { n: n('reads', 'free') }), tr('30 jours d’historique des prix')],
  plus: [tr('{n} scans par IA par mois', { n: n('reads', 'plus') }), tr('{n} pages de classeur d’un coup par mois', { n: n('pages', 'plus') }), tr('6 mois d’historique des prix'), tr('Tes cartes gradées'), tr('{n} alertes de prix', { n: n('alerts', 'plus') })],
  ultra: [tr('Scans, pages et alertes illimités'), tr('Tout l’historique des prix'), tr('Ton bénéfice, carte par carte'), tr('Tes listes de vente'), tr('Export vers Excel')],
})

/** Les trois formules en cartes, les mêmes dans l'appli et sur l'accueil public. Au téléphone, une à la fois. */
export function PlanCards({ on, pick, offer, mine = null, action }: { on: Tier; pick: (t: Tier) => void; offer: boolean; mine?: Tier | null; action?: (t: Tier) => ReactNode }) {
  const phone = usePhone(), list = points()
  return <>
    {phone && <div className="fo-seg" role="group" aria-label={tr('Les formules')}>{TIERS.map(x => <button key={x} type="button" aria-pressed={on === x} onClick={() => pick(x)}>{tr(TIER_NAME[x])}</button>)}</div>}
    <div className="fo-cards">
      {TIERS.filter(x => !phone || x === on).map(x => (
        <article key={x} className={'fo-c ' + x}>
          <Hand n={x === 'free' ? 1 : x === 'plus' ? 3 : 5} />
          <div className="fo-in">
            <h3>{tr(TIER_NAME[x])}{mine === x && <em>{tr('Ta formule')}</em>}</h3>
            <p className="fo-price"><b className="num">{x === 'free' ? '0 €' : eur(PRICE[x])}</b>{x !== 'free' && <span>{tr('par mois')}</span>}</p>
            {offer && <p className="fo-first">{x === 'free' ? '' : tr('{p} le premier mois avec l’offre', { p: eur(offerPrice(x)) })}</p>}
            {x !== 'free' && <p className="fo-plus">{x === 'plus' ? tr('Tout le gratuit, avec en plus :') : tr('Tout Pro, avec en plus :')}</p>}
            <ul>{list[x].map(p => <li key={p}><Yes />{p}</li>)}</ul>
            {action?.(x)}
          </div>
        </article>
      ))}
    </div>
  </>
}
