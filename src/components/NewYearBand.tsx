import { Link } from 'react-router-dom'
import { party } from '../lib/fete'
import { t as tr } from '../lib/i18n'
import { Stage, useOpen } from './NewYear'

/** Le bandeau de l'accueil, pendant les dix jours. `go` : sur la page de présentation, on entre d'abord dans l'appli. */
export function NewYearBand({ go }: { go?: (to: string) => void }) {
  const year = party(), covered = useOpen()
  if (year == null) return null
  const label = tr('Voir l’offre')
  return (
    <section className="ny-band">
      {!covered && <Stage year={year} cards={7} />}
      <div className="ny-say">
        <h2>{tr('Bonne année {y} !', { y: year })}</h2>
        <p>{tr('Jusqu’au 10 janvier, garde ton premier mois de Pro ou Ultra à moitié prix.')}</p>
        {go ? <button type="button" className="ny-btn" onClick={() => go('/formules')}>{label}</button> : <Link to="/formules" className="ny-btn">{label}</Link>}
      </div>
    </section>
  )
}
