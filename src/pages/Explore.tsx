import { t as tr } from '../lib/i18n'
import GameTiles from '../components/GameTiles'

export default function Explore() {
  return (
    <div className="stack fade-in" style={{ gap: 20 }}>
      <h1>{tr('Catalogue')}</h1>
      <GameTiles />
    </div>
  )
}
