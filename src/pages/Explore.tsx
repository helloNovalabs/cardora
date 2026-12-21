import { t as tr } from '../lib/i18n'
import { Link } from 'react-router-dom'
import GameTiles from '../components/GameTiles'
import { GameLogo } from '../components/Logos'
import { GAMES } from '../lib/games'
import { Ambient } from '../components/Ambient'
import { fmt, unitValue, useCollection } from '../lib/store'

/** Pokémon Japon et Chine s'ouvrent depuis la page Pokémon : on les compte avec Pokémon. */
const base = (g: string) => (g === 'pokemonjp' || g === 'pokemonzh' ? 'pokemon' : g)

/** En haut du Catalogue : ce que vaut ta collection, et un raccourci vers chaque jeu où tu as des cartes. */
function MyGames() {
  const s = useCollection()
  const per = new Map<string, { cards: number; value: number; binders: number }>()
  const get = (g: string) => per.get(g) ?? (per.set(g, { cards: 0, value: 0, binders: 0 }), per.get(g)!)
  for (const o of Object.values(s.owned)) { const x = get(base(o.card.game)); x.cards += o.qty; x.value += (unitValue(o) ?? 0) * o.qty }
  for (const f of s.followed) get(base(f.game)).binders++
  const list = [...per.entries()].map(([id, x]) => ({ id, ...x, name: GAMES.find(g => g.id === id)?.name ?? id })).sort((a, b) => b.value - a.value || b.cards - a.cards)
  if (!list.length) return null
  const best = Object.values(s.owned).sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)).slice(0, 3).map(o => o.card)
  const cards = list.reduce((n, g) => n + g.cards, 0), value = list.reduce((n, g) => n + g.value, 0)
  return (
    <section className="cs-sum ct-sum">
      <Ambient cards={best} />
      <div className="cs-total">
        <span>{tr('Ta collection')}</span>
        <b className="num">{fmt(value)}</b>
        <small>{tr(cards > 1 ? '{n} cartes' : '{n} carte', { n: cards })}, {tr(list.length > 1 ? 'dans {n} jeux' : 'dans {n} jeu', { n: list.length })}</small>
      </div>
      <ul className="ct-games">
        {list.slice(0, 4).map(g => (
          <li key={g.id}>
            <Link to={`/jeux/${g.id}`} aria-label={g.name}>
              <span className="ct-logo"><GameLogo game={g.id} name={g.name} /></span>
              <span className="ct-txt">
                <b>{tr(g.cards > 1 ? '{n} cartes' : '{n} carte', { n: g.cards })}</b>
                <small>{g.binders ? tr(g.binders > 1 ? '{n} classeurs' : '{n} classeur', { n: g.binders }) : tr('Aucun classeur')}</small>
              </span>
              <b className="num">{fmt(g.value)}</b>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function Explore() {
  return (
    <div className="stack fade-in" style={{ gap: 20 }}>
      <div className="stack" style={{ gap: 6 }}>
        <h1>{tr('Catalogue')}</h1>
        <p className="muted small">{tr('Tous les jeux, leurs extensions et leurs cartes. Ouvre une extension et touche « Suivre ce classeur » pour la ranger dans Ma collection.')}</p>
      </div>
      <MyGames />
      <GameTiles />
    </div>
  )
}
