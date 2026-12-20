import { t as tr } from '../lib/i18n'
import { IScan } from './Icons'
import { LangTag } from './Lang'

const IMG = 'https://assets.tcgdex.net/fr/sv/sv08.5/001/high.webp'

/** Accueil et présentation : aperçu des fonctions du 12/12 (badge Scannée, exemplaires, valeur gradée) sur une carte d'exemple. */
export function Showcase() {
  return (
    <section className="shw" aria-labelledby="shw-title">
      <div className="shw-head">
        <h2 id="shw-title">{tr('Range ta collection comme un pro')}</h2>
        <p>{tr('Chaque exemplaire avec sa version, sa langue et sa vraie valeur.')}</p>
      </div>
      <div className="shw-grid">
        <article className="shw-box">
          <div className="shw-demo shw-card">
            <img src={IMG} alt="" loading="lazy" width={120} height={167} />
            <span className="scan-badge"><IScan /><span>{tr('Scannée')}</span></span>
          </div>
          <h3>{tr('Scannée, pas de triche')}</h3>
          <p>{tr('Une carte ajoutée en la scannant reçoit le badge « Scannée ». On sait qu’elle est vraiment là.')}</p>
        </article>
        <article className="shw-box">
          <div className="shw-demo">
            <span className="kicker">{tr('Mes exemplaires')}</span>
            <ul className="copies-list">
              <li><span className="copies-what"><b>{tr('Normale')}</b><LangTag code="fr" small /><span className="scan-badge"><IScan /><span>{tr('{n} scannée(s)', { n: 1 })}</span></span></span><b>×2</b></li>
              <li><span className="copies-what"><b>{tr('Reverse Masterball')}</b><LangTag code="en" small /></span><b>×1</b></li>
              <li><span className="copies-what"><b>{tr('Reverse')}</b><LangTag code="ja" small /><span className="muted small">{tr('Neuf')}</span></span><b>×1</b></li>
            </ul>
          </div>
          <h3>{tr('Chaque version, chaque langue')}</h3>
          <p>{tr('Normale, Reverse, Masterball, en français, anglais ou japonais : tu notes exactement ce que tu as.')}</p>
        </article>
        <article className="shw-box">
          <div className="shw-demo shw-grade">
            <span className="kicker">{tr('Gradation')}</span>
            <div className="shw-psa"><b>PSA 10</b><span className="shw-val">386 €</span></div>
            <span className="muted small">{tr('D’après 12 ventes eBay')} ({tr('exemple')})</span>
          </div>
          <h3>{tr('La note donne la valeur')}</h3>
          <p>{tr('Choisis PSA 10, BGS 9,5 ou CGC 9 : la valeur gradée s’affiche toute seule, d’après les vraies ventes.')}</p>
        </article>
      </div>
    </section>
  )
}
