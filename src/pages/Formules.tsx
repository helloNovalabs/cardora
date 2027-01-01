import { useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import '../formules.css'
import { getAppLang, t as tr } from '../lib/i18n'
import { goStripe, goUltra, tierIn, usePlus } from '../lib/plus'
import { FAIR_PAGES, FAIR_READS, PRICE, RIGHTS, SELLER, TIER_NAME, type Paid, type Tier } from '../lib/plusInfo'
import { OFFER, offerPrice, party } from '../lib/fete'
import { saveOffer, useAccount } from '../lib/sync'
import { usePhone } from '../lib/usePhone'
import { PlanCards, TIERS, Yes, eur } from '../components/PlanCards'
import { IChevron } from '../components/Icons'
import '../fete.css'

const day = (d: string) => new Date(d).toLocaleDateString(getAppLang(), { day: 'numeric', month: 'long', year: 'numeric' })
const No = () => <span className="fo-no" role="img" aria-label={tr('Non')} />

/** Gratuit, Pro, Ultra : trois cartes, puis le tableau complet. Seulement ce que l'appli fait vraiment. */
export default function Formules() {
  const acc = useAccount(), data = usePlus(acc.email), [params] = useSearchParams(), thanks = params.has('merci'), phone = usePhone()
  const mine = data?.plus ?? null, tier = tierIn(data)
  const asked = TIERS.find(x => x === params.get('f')) ?? null, [see, setSee] = useState<Tier | null>(asked), [sure, setSure] = useState(false)
  const [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null)
  // Au téléphone, une formule à la fois ; sur ordinateur, les trois côte à côte
  const on: Tier = see ?? (mine ? tier : 'plus')
  // L'offre du Nouvel An : gardée dans le compte, elle reste après le 10 janvier
  const kept = !mine && acc.profile.offer === OFFER, offer = !mine && (kept || party() != null)
  const keep = () => run(() => saveOffer(OFFER).catch(() => 'Pas pu enregistrer. Vérifie ta connexion internet et réessaie.'), true)
  const run = async (f: () => Promise<string | null>, stay = false) => { setBusy(true); setErr(null); const e = await f(); setErr(e); if (e || stay) { setBusy(false); setSure(false) } }
  const month = (n: number) => tr('{n} par mois', { n }), yes = (b: boolean) => (b ? <Yes /> : <No />)
  const rows: [string, (t: Tier) => ReactNode, string?][] = [
    [tr('Scans par IA'), t => (t === 'ultra' ? tr('Illimités') : month(RIGHTS[t].reads)), tr('Reconnaître une carte à son image reste gratuit et sans limite. L’IA sert pour le reste.')],
    [tr('Pages de classeur d’un coup'), t => (t === 'ultra' ? tr('Illimitées') : RIGHTS[t].pages ? month(RIGHTS[t].pages) : <No />)],
    [tr('Historique des prix'), t => (t === 'free' ? tr('30 jours') : t === 'plus' ? tr('6 mois') : tr('Tout'))],
    [tr('Cartes gradées'), t => yes(RIGHTS[t].graded)],
    [tr('Alertes de prix'), t => (t === 'ultra' ? tr('Illimitées') : RIGHTS[t].alerts || <No />)],
    [tr('Export vers Excel'), t => yes(RIGHTS[t].csv)],
    [tr('Bénéfice par carte et listes de vente'), t => yes(RIGHTS[t].profit)],
  ]
  const buy = (x: Paid) => acc.email
    ? <button className="btn primary" disabled={busy || !data} onClick={() => run(async () => (offer && !kept ? await saveOffer(OFFER) : null) ?? goStripe('payer', x))}>{busy ? tr('Ouverture du paiement…') : offer ? tr('Prendre {f} et payer {p} maintenant', { f: TIER_NAME[x], p: eur(offerPrice(x)) }) : tr('Prendre {f} et payer {p} par mois', { f: TIER_NAME[x], p: eur(PRICE[x]) })}</button>
    : <Link className="btn primary" to="/compte?creer=1">{tr('Créer un compte pour s’abonner')}</Link>
  const soon = !mine && !!data && !data.open
  return (
    <div className="stack fade-in fo">
      <header>
        <h1>{mine ? tr('Tu as Cardora {f}', { f: TIER_NAME[tier] }) : tr('Choisis ta formule')}</h1>
        <p className="muted">{mine
          ? mine.cancel ? tr('Ton abonnement s’arrête le {d}. Tu le gardes jusque-là.', { d: day(mine.until) }) : tr('Prochain paiement le {d}.', { d: day(mine.until) })
          : soon ? tr('En ce moment, tout est gratuit pour tout le monde. Voici les formules qui arrivent.') : tr('Ranger tes cartes et voir leur prix reste gratuit.')}</p>
        {thanks && !mine && data && <p role="status">{tr('Ton paiement est en cours de confirmation. Recharge la page dans une minute.')}</p>}
      </header>

      {offer && <section className="fo-offer" role={kept ? 'status' : undefined}>
        <div><b>{kept ? tr('Ton offre du Nouvel An est gardée') : tr('Ton premier mois à moitié prix')}</b>
        <span>{kept ? tr('Ton premier mois de Pro ou Ultra sera à moitié prix quand les abonnements ouvriront.') : soon ? tr('Garde l’offre jusqu’au 10 janvier : c’est gratuit et ça ne t’engage à rien.') : tr('Offre du Nouvel An, jusqu’au 10 janvier')}</span></div>
        {soon && !kept && (acc.email
          ? <button className="ny-btn" disabled={busy} onClick={keep}>{busy ? tr('Un instant…') : tr('Garder mon offre')}</button>
          : <Link className="ny-btn" to="/compte?creer=1">{tr('Créer un compte pour garder l’offre')}</Link>)}
      </section>}

      <PlanCards on={on} pick={setSee} offer={offer} mine={mine ? tier : null} action={x => !mine && data?.open && x !== 'free' && buy(x)} />

      {mine && <div className="fo-pay">
        {tier === 'plus' && !mine.cancel && (sure
          ? <><p>{tr('Tu paies maintenant la différence pour les jours qui restent, puis {p} par mois.', { p: eur(PRICE.ultra) })}</p><button className="btn primary" disabled={busy} onClick={() => run(goUltra, true)}>{busy ? tr('Un instant…') : tr('Payer et passer à Ultra')}</button></>
          : <button className="btn primary" onClick={() => setSure(true)}>{tr('Passer à Ultra')}</button>)}
        <button className="btn" disabled={busy} onClick={() => run(() => goStripe('gerer'))}>{tr('Gérer ou résilier')}</button>
      </div>}
      {!mine && data?.open && <div className="fo-pay">
        <p className="small muted">{tr('Sans engagement. Renouvelé chaque mois au même prix, jusqu’à ce que tu résilies ici en deux clics. Le paiement se fait chez Stripe : Cardora ne voit pas ta carte bancaire.')}</p>
      </div>}
      {err && <p role="alert" style={{ color: 'var(--down)' }}>{tr(err)}</p>}

      <details className="fo-more" open={!phone}>
        <summary>{tr('Tout comparer')}<IChevron /></summary>
        <table className={'fo-tab on-' + on}>
          <thead><tr><td />{TIERS.map(x => <th key={x} scope="col" className={x}><span><b>{tr(TIER_NAME[x])}</b></span></th>)}</tr></thead>
          <tbody>{rows.map(([l, f, more]) => (
            <tr key={l}><th scope="row">{l}{more && <small>{more}</small>}</th>{TIERS.map(x => <td key={x} className={x}>{f(x)}</td>)}</tr>))}</tbody>
        </table>
      </details>

      <section className="fo-law small">
        <h2>{tr('Conditions')}</h2>
        {offer && <p>{tr('Offre du Nouvel An : à garder dans ton compte du 1er au 10 janvier 2027, une fois par personne. Le premier mois coûte {a} pour Pro ou {b} pour Ultra, puis {c} ou {d} par mois.', { a: eur(offerPrice('plus')), b: eur(offerPrice('ultra')), c: eur(PRICE.plus), d: eur(PRICE.ultra) })}</p>}
        <p>{tr('Illimité veut dire un usage normal pour une personne : au-delà de {n} scans ou {p} pages dans le mois, Cardora s’arrête jusqu’au mois suivant.', { n: FAIR_READS.toLocaleString(getAppLang()), p: FAIR_PAGES })}</p>
        <p>{tr('Vendu par {n}.', { n: SELLER.name })} {SELLER.siret && `SIRET ${SELLER.siret}. `}{tr('Une question ou un problème :')} <a className="link" href={`mailto:${SELLER.contact}`}>{SELLER.contact}</a>.</p>
        <p>{tr('Tu as 14 jours après l’achat pour changer d’avis : écris à cette adresse et tu es remboursé.')} {tr('Si tu as moins de 18 ans, demande d’abord à tes parents.')}</p>
        <p>{tr('Quand l’abonnement s’arrête, tu gardes ton compte, toutes tes cartes, tes notes et tes prix. Tu reviens seulement aux limites de la formule gratuite.')}</p>
        {SELLER.mediator && <p>{tr('Médiateur de la consommation :')} {SELLER.mediator}</p>}
      </section>
    </div>
  )
}
