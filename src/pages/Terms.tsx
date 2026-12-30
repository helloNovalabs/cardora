import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { MIN_AGE } from '../lib/terms'

const OWNER = 'BRILVA Labs'
const CONTACT = 'contact@brilva.fr'
/** À changer quand le texte change (et TERMS dans lib/terms.ts). */
const UPDATED = '30 décembre 2026'

/** Conditions d'utilisation : seulement ce que l'appli fait vraiment. */
export default function Terms() {
  const n = MIN_AGE
  return (
    <div className="stack fade-in cf">
      <header>
        <h1>{tr('Conditions d’utilisation')}</h1>
        <p className="muted">{tr('Les règles pour utiliser Cardora, et ce que tu peux en attendre.')}</p>
        <p className="small muted">{tr('Mis à jour le {d}', { d: tr(UPDATED) })}</p>
      </header>

      <section className="box cf-short">
        <h2>{tr('En bref')}</h2>
        <ul>
          <li>{tr('Un compte à partir de {n} ans, ou plus jeune avec l’accord d’un parent.', { n })}</li>
          <li>{tr('Respecte les autres : pas d’insulte, pas d’arnaque.')}</li>
          <li>{tr('Les prix sont des repères, pas une promesse.')}</li>
          <li>{tr('Tes échanges se font entre vous : Cardora ne livre rien et ne garde pas d’argent.')}</li>
        </ul>
      </section>

      <section>
        <h2>{tr('Qui propose Cardora')}</h2>
        <p>{tr('Cardora est proposé par {n}. En utilisant l’appli, tu acceptes ces règles.', { n: OWNER })} {tr('Pour toute question, écris à')} <a className="link" href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
      </section>

      <section>
        <h2>{tr('Ton âge')}</h2>
        <p>{tr('Tu peux créer un compte seul à partir de {n} ans. Si tu es plus jeune, demande à un parent de le créer avec toi : il lit ces règles et la page Confidentialité, et il est d’accord.', { n })}</p>
        <p>{tr('Si ton pays demande un autre âge, c’est celui de ton pays qui compte. Un parent peut nous écrire pour faire supprimer le compte de son enfant.')}</p>
      </section>

      <section>
        <h2>{tr('Ton compte')}</h2>
        <p>{tr('Ton compte est à toi : ne donne jamais le code reçu par e-mail. Cardora ne te le demandera jamais dans un message.')}</p>
        <p>{tr('Tu peux supprimer ton compte quand tu veux, tout en bas de Mon profil.')}</p>
      </section>

      <section>
        <h2>{tr('Messages, groupes et appels')}</h2>
        <p>{tr('Ce qui est interdit :')}</p>
        <ul>
          <li>{tr('insulter, menacer ou harceler quelqu’un, ou tenir des propos haineux ;')}</li>
          <li>{tr('envoyer des images ou des messages à caractère sexuel ou violent ;')}</li>
          <li>{tr('demander à un mineur son adresse, une photo de lui ou un rendez-vous ;')}</li>
          <li>{tr('se faire passer pour quelqu’un d’autre, vendre de fausses cartes ou arnaquer ;')}</li>
          <li>{tr('envoyer de la publicité en masse, ou essayer d’abîmer le site.')}</li>
        </ul>
      </section>

      <section>
        <h2>{tr('Signaler un problème')}</h2>
        <p>{tr('Touche un message reçu, puis « Signaler ce message ». Tu peux aussi signaler et bloquer une personne depuis sa page.')}</p>
        <p>{tr('Nous regardons chaque signalement. Si les règles ne sont pas respectées, nous pouvons effacer un contenu ou fermer un compte. Si tu penses que c’est une erreur, écris-nous.')}</p>
        <p>{tr('En cas de danger, préviens un adulte et appelle le 17 ou le 112. En France, le 3018 aide gratuitement les jeunes contre le harcèlement en ligne.')}</p>
      </section>

      <section>
        <h2>{tr('Les prix')}</h2>
        <p>{tr('Les prix viennent de sites de vente et changent tous les jours. Ils peuvent être faux ou en retard, surtout pour les cartes rares, abîmées ou gradées. Vérifie toujours avant d’acheter ou de vendre.')}</p>
        <p>{tr('Cardora ne donne pas de conseil d’investissement : une carte peut perdre de la valeur.')}</p>
      </section>

      <section>
        <h2>{tr('Le scan et l’IA')}</h2>
        <p>{tr('La reconnaissance des cartes et les réponses de l’IA peuvent se tromper. Le scan ne dit pas si une carte est vraie.')}</p>
      </section>

      <section>
        <h2>{tr('Les échanges et les achats')}</h2>
        <p>{tr('Cardora aide à préparer un échange, mais l’accord se fait entre vous deux. Nous n’envoyons pas les cartes, nous ne gardons pas l’argent et nous ne vérifions pas leur état. Si tu es mineur, fais tes échanges avec un parent.')}</p>
        <p>{tr('Les boutons d’achat ouvrent d’autres sites. Ce sont leurs règles qui s’appliquent là-bas.')}</p>
      </section>

      <section>
        <h2>{tr('Le site')}</h2>
        <p>{tr('Nous faisons de notre mieux, mais Cardora peut être en panne ou changer. Pense à télécharger ta collection de temps en temps, dans Mon profil. Rien ici ne retire les droits que la loi te donne.')}</p>
        <p>{tr('Les noms et les images des cartes appartiennent à leurs éditeurs. Cardora n’est ni fait ni approuvé par eux.')}</p>
      </section>

      <section>
        <h2>{tr('Si ces règles changent')}</h2>
        <p>{tr('La date en haut change aussi. Pour un changement important, nous te prévenons dans l’appli ou par e-mail. Le droit français s’applique, sans t’enlever la protection de la loi de ton pays.')}</p>
        <div><Link to="/confidentialite" className="btn">{tr('Lire la page Confidentialité')}</Link></div>
      </section>
    </div>
  )
}
