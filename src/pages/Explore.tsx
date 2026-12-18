import { t as tr } from '../lib/i18n'
import GameTiles from '../components/GameTiles'

export default function Explore() {
  return (
    <div className="stack fade-in" style={{ gap: 20 }}>
      <div className="stack" style={{ gap: 6 }}>
        <h1>{tr('Catalogue')}</h1>
        <p className="muted small">{tr('Tous les jeux, leurs extensions et leurs cartes. Ouvre une extension et touche « Suivre ce classeur » pour la ranger dans Ma collection.')}</p>
      </div>
      <GameTiles />
    </div>
  )
}
