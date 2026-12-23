import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import '../formules.css'
import { getAppLang, t as tr } from '../lib/i18n'
import { goStripe, usePlus } from '../lib/plus'
import { FREE_READS, PLUS_PRICE, PLUS_READS, SELLER, type Period } from '../lib/plusInfo'
import { useAccount } from '../lib/sync'

const eur = (cents: number) => (cents / 100).toLocaleString(getAppLang(), { style: 'currency', currency: 'EUR' })
const day = (d: string) => new Date(d).toLocaleDateString(getAppLang(), { day: 'numeric', month: 'long', year: 'numeric' })

/** Gratuit ou Cardora Plus. Seulement ce que l'appli fait vraiment. */
export default function Formules() {
  const acc = useAccount(), data = usePlus(acc.email), thanks = useSearchParams()[0].has('merci')
  const [period, setPeriod] = useState<Period>('year')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const mine = data?.plus ?? null
  const go = async (a: 'payer' | 'gerer') => { setBusy(true); setErr(null); const e = await goStripe(a, period); setErr(e); if (e) setBusy(false) }
  return (
    <div className="stack fade-in fo">
      <header>
        <h1>{mine ? tr('Tu as Cardora Plus') : tr('Cardora Plus')}</h1>
        <p className="muted">{mine
          ? mine.cancel ? tr('Ton abonnement s’arrête le {d}. Tu le gardes jusque-là.', { d: day(mine.until) }) : tr('Prochain paiement le {d}.', { d: day(mine.until) })
          : tr('Cardora reste gratuit. Plus est là pour ceux qui scannent beaucoup.')}</p>
        {thanks && !mine && data && <p role="status">{tr('Ton paiement est en cours de confirmation. Recharge la page dans une minute.')}</p>}
      </header>

      <table className="fo-tab">
        <thead><tr><td /><th scope="col">{tr('Gratuit')}</th><th scope="col" className="on">Plus</th></tr></thead>
        <tbody>
          <tr><th scope="row">{tr('Cartes, classeurs et scellé')}</th><td>{tr('Sans limite')}</td><td className="on">{tr('Sans limite')}</td></tr>
          <tr><th scope="row">{tr('Scan d’une carte par son image')}<small>{tr('Pokémon, One Piece, Dragon Ball, Lorcana et six autres jeux')}</small></th><td>{tr('Sans limite')}</td><td className="on">{tr('Sans limite')}</td></tr>
          <tr><th scope="row">{tr('Lectures par l’IA')}<small>{tr('Pages de classeur, boosters et blisters, annonces, conseils, cartes que l’image ne suffit pas à reconnaître')}</small></th><td>{tr('{n} par jour', { n: FREE_READS })}</td><td className="on"><b>{tr('{n} par jour', { n: PLUS_READS })}</b></td></tr>
        </tbody>
      </table>

      {mine ? <div className="fo-pay"><button className="btn primary" disabled={busy} onClick={() => go('gerer')}>{tr('Gérer ou résilier')}</button></div>
        : data && !data.open ? <p className="muted">{tr('Les abonnements ne sont pas encore ouverts.')}</p>
          : <div className="fo-pay">
            <div className="fo-per" role="radiogroup" aria-label={tr('Durée')}>
              {(['year', 'month'] as const).map(p => (
                <button key={p} type="button" role="radio" aria-checked={period === p} className={period === p ? 'on' : ''} onClick={() => setPeriod(p)}>
                  <span>{p === 'year' ? tr('Un an') : tr('Un mois')}</span><b className="num">{eur(PLUS_PRICE[p])}</b>
                  <small>{p === 'year' ? tr('soit {p} par mois', { p: eur(Math.round(PLUS_PRICE.year / 12)) }) : tr('sans engagement')}</small>
                </button>))}
            </div>
            {acc.email
              ? <button className="btn primary" disabled={busy || !data} onClick={() => go('payer')}>{busy ? tr('Ouverture du paiement…') : tr('S’abonner et payer {p}', { p: eur(PLUS_PRICE[period]) })}</button>
              : <Link className="btn primary" to="/compte?creer=1">{tr('Créer un compte pour s’abonner')}</Link>}
            <p className="small muted">{period === 'year' ? tr('Renouvelé chaque année au même prix, jusqu’à ce que tu résilies.') : tr('Renouvelé chaque mois au même prix, jusqu’à ce que tu résilies.')} {tr('Tu résilies ici en deux clics. Le paiement se fait chez Stripe : Cardora ne voit pas ta carte bancaire.')}</p>
          </div>}
      {err && <p role="alert" style={{ color: 'var(--down)' }}>{tr(err)}</p>}

      <section className="fo-law small">
        <h2>{tr('Conditions')}</h2>
        <p>{tr('Vendu par {n}.', { n: SELLER.name })} {SELLER.siret && `SIRET ${SELLER.siret}. `}{tr('Une question ou un problème :')} <a className="link" href={`mailto:${SELLER.contact}`}>{SELLER.contact}</a>.</p>
        <p>{tr('Tu as 14 jours après l’achat pour changer d’avis : écris à cette adresse et tu es remboursé.')} {tr('Si tu as moins de 18 ans, demande d’abord à tes parents.')}</p>
        <p>{tr('Quand l’abonnement s’arrête, tu gardes ton compte et toutes tes cartes : tu reviens seulement à {n} lectures par jour.', { n: FREE_READS })}</p>
        {SELLER.mediator && <p>{tr('Médiateur de la consommation :')} {SELLER.mediator}</p>}
      </section>
    </div>
  )
}
