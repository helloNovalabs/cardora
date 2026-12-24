import { getAppLang, t as tr } from '../lib/i18n'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { GAMES, pickGames, type GameMeta } from '../lib/games'
import { useCollection } from '../lib/store'
import { ISearch } from './Icons'
import { GameFace } from './GameFace'
import { sportRegion } from '../lib/sport'
import { useFavGames } from '../lib/sync'
import { usePhone } from '../lib/usePhone'

type Shelf = { id: string; title: string; hint: string; has: (g: GameMeta) => boolean }
const SHELVES: Shelf[] = [
  { id: 'big', title: 'Les plus collectionnés', hint: '', has: g => g.shelf === 'big' },
  { id: 'sport', title: 'Sport', hint: '', has: g => g.shelf === 'sport' },
  { id: 'more', title: 'Tous les autres jeux', hint: '', has: g => g.shelf === 'more' },
]
/** Appli en français : seulement les jeux qui existent en français (pickGames). */
const SHELVES_FR: Shelf[] = [
  { id: 'big', title: 'En français', hint: '', has: g => g.shelf !== 'sport' }, SHELVES[1],
]

const US_FIRST = ['baseball', 'basket', 'nfl', 'hockey', 'foot', 'f1', 'golf']

/** Les jeux en tuiles toutes pareilles : trois rayons et une recherche (page Classeurs). */
export default function GameTiles() {
  const col = useCollection()
  const favs = useFavGames()
  const [q, setQ] = useState('')
  const phone = usePhone(), [all, setAll] = useState<Record<string, boolean>>({})
  const per: Record<string, number> = {}
  for (const o of Object.values(col.owned)) { const g = o.card.game === 'pokemonjp' || o.card.game === 'pokemonzh' ? 'pokemon' : o.card.game; per[g] = (per[g] ?? 0) + o.qty }

  const tile = (g: GameMeta, big = false) => (
    <Link key={g.id} to={`/jeux/${g.id}`} className="gt" aria-label={g.name}>
      <GameFace g={g} big={big} />
      {per[g.id] ? <span className="gt-count">{per[g.id]} {tr(per[g.id] > 1 ? 'cartes' : 'carte')}</span> : null}
    </Link>
  )

  const t = q.trim().toLowerCase()
  // Pokémon Chine s'ouvre depuis la page Pokémon (choix de la langue)
  const pick = pickGames()
  const shown = pick.filter(g => !t || g.name.toLowerCase().includes(t))
  // Au téléphone, chaque jeu une seule fois : ceux où j'ai des cartes et mes favoris en haut, le reste dans les rayons
  // Un jeu où j'ai des cartes mais qui n'est plus proposé dans cette langue y reste aussi
  const kept = Object.keys(per).filter(id => !pick.some(g => g.id === id))
  const ids = phone ? [...new Set([...Object.keys(per).sort((a, b) => per[b] - per[a]), ...favs])] : [...new Set([...favs, ...kept])]
  const mine = ids.map(id => GAMES.find(g => g.id === id)).filter((g): g is GameMeta => !!g)
  return (
    <div className="stack" style={{ gap: 22 }}>
      <div className="search">
        <ISearch />
        <input className="field" placeholder={tr('Chercher parmi {n} jeux', { n: pick.length })} value={q} onChange={e => setQ(e.target.value)} />
      </div>
      {!t && mine.length > 0 && (
          <section className="stack" style={{ gap: 10 }}>
            <div className="sec-h"><h2>{tr('Mes jeux')}</h2><Link to="/compte" className="link small">{tr('Changer')}</Link></div>
            <div className="gt-grid">{mine.map(g => tile(g, phone))}</div>
          </section>
      )}
      {(getAppLang() === 'fr' ? SHELVES_FR : SHELVES).map(sh => {
        const list = shown.filter(g => sh.has(g) && (!phone || t || !mine.includes(g)))
        // En anglais, les sports américains d'abord
        if (sh.id === 'sport' && sportRegion() === 'us') { const at = (g: GameMeta) => { const i = US_FIRST.indexOf(g.id); return i < 0 ? 9 : i }; list.sort((a, b) => at(a) - at(b)) }
        if (!list.length) return null
        const cut = phone && !t && !all[sh.id] && sh.id !== 'big' && list.length > 6 ? 4 : list.length
        return (
          <section key={sh.id} className="stack" style={{ gap: 10 }}>
            <div className="sec-h"><h2>{tr(sh.title)}</h2><span className="muted small">{list.length}</span></div>
            {sh.hint && <p className="muted tiny" style={{ marginTop: -4 }}>{tr(sh.hint)}</p>}
            <div className={'gt-grid' + (sh.id === 'more' ? ' small' : sh.id === 'sport' ? ' five' : list.length % 4 === 1 && list.length > 4 ? ' lead' : '')}>{list.slice(0, cut).map(g => tile(g))}</div>
            {cut < list.length && <button type="button" className="btn" onClick={() => setAll(a => ({ ...a, [sh.id]: true }))}>{tr('Tout voir')} ({list.length})</button>}
          </section>
        )
      })}
      {shown.length === 0 && <p className="muted small empty">{tr("Aucun jeu ne s'appelle comme ça. Essaie un autre mot.")}</p>}
    </div>
  )
}
