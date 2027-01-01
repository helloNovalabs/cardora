import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { useTitle } from '../lib/title'

/** Une adresse qui n'existe pas (lien mal recopié, page retirée). */
export default function NotFound() {
  useTitle(tr('Page introuvable'))
  // Google ne doit pas garder cette adresse
  return (
    <div className="stack fade-in" style={{ gap: 18, maxWidth: 560 }}>
      <meta name="robots" content="noindex" />
      <h1>{tr('Page introuvable')}</h1>
      <p className="muted">{tr('Cette adresse n’existe pas, ou plus. Vérifie le lien, ou repars d’ici.')}</p>
      <div className="row wrap" style={{ gap: 10 }}>
        <Link to="/" className="btn primary">{tr('Retour à l’accueil')}</Link>
        <Link to="/chercher" className="btn">{tr('Chercher une carte')}</Link>
      </div>
    </div>
  )
}
