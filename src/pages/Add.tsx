import { t as tr } from '../lib/i18n'
import { CardFace } from '../components/CardFace'
import { Scanner } from '../components/Scanner'
import { Scans } from '../components/Scans'
import type { ScanMode } from '../lib/scanTypes'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { canSearch, priceFor, searchCards } from '../lib/games'
import { addCard, fmt, unitValue, useCollection } from '../lib/store'
import { MiniPage } from '../components/MiniPage'
import type { Card, GameId } from '../lib/types'
import { gameColor } from '../lib/games'
import { IPlus, ISearch } from '../components/Icons'
import { GameMark } from '../components/Logos'
import { ImportBox } from '../components/ImportBox'
import type { CSSProperties } from 'react'
import { toast } from '../lib/toast'
import { favFirst, useStartGame } from '../lib/favGames'
import { useFavGames } from '../lib/sync'

const OPTIONS: { id: GameId; name: string }[] = [
  { id: 'pokemon', name: 'Pokémon' },
  { id: 'yugioh', name: 'Yu-Gi-Oh!' },
  { id: 'lorcana', name: 'Lorcana' },
  { id: 'magic', name: 'Magic' },
  { id: 'onepiece', name: 'One Piece' },
  { id: 'autre', name: 'Autres jeux' },
]

/** La carte montrée dans le viseur tant qu'on n'a encore rien ajouté. */
const DEMO = 'https://assets.tcgdex.net/fr/sv/sv03.5/199/high.webp'

/** Un vrai coffret, dans le viseur du scellé (Évolutions Prismatiques). */
const BOX = 'https://tcgplayer-cdn.tcgplayer.com/product/593355_in_1000x1000.jpg'

export default function Add() {
  const col = useCollection()
  const favs = useFavGames()
  const last = Object.values(col.owned).sort((a, b) => b.addedAt - a.addedAt)
  const [game, setGame] = useStartGame(g => OPTIONS.some(o => o.id === g))
  const [params] = useSearchParams()
  const [q, setQ] = useState(() => params.get('q') ?? '')
  const [res, setRes] = useState<Card[] | null>(null)
  const [busy, setBusy] = useState(false)
  const t = useRef<number | undefined>(undefined)

  useEffect(() => {
    window.clearTimeout(t.current)
    if (!canSearch(game) || q.trim().length < 2) { setRes(null); return }
    setBusy(true)
    t.current = window.setTimeout(() => {
      searchCards(game, q).then(setRes).catch(() => setRes([])).finally(() => setBusy(false))
    }, 350)
  }, [q, game])

  const [scanning, setScanning] = useState<ScanMode | null>(null)
  // « Mes scans » touché dans la caméra : on descend jusqu'à la liste
  const { hash } = useLocation()
  useEffect(() => { if (hash === '#scans' && !scanning) window.setTimeout(() => document.getElementById('scans')?.scrollIntoView({ block: 'center' }), 60) }, [hash, scanning])

  const add = async (c: Card) => {
    toast(tr('{c} ajoutée', { c: c.name }), { img: c.image })
    addCard(c, await priceFor(c))
  }

  return (
    <div className="stack fade-in" style={{ gap: 16 }}>
      <div className="stack" style={{ gap: 6 }}>
        <h1>{tr('Ajouter une carte')}</h1>
        <p className="muted small">{tr('Scanne ta carte, ou tape son nom et touche-la.')}</p>
      </div>

      <div className="sc-two">
        <button type="button" className="sc-big" onClick={() => setScanning('card')}>
          <span className="sc-stage" aria-hidden><span className="sc-frame">{last[0] ? <CardFace card={last[0].card} /> : <img src={DEMO} alt="" />}</span></span>
          <b>{tr('Scanner une carte')}</b><span>{tr('Vise ta carte avec la caméra, Cardora la reconnaît.')}</span>
        </button>
        <button type="button" className="sc-big page" onClick={() => setScanning('page')}>
          <span className="sc-stage" aria-hidden><MiniPage mine={last.slice(0, 9)} /></span>
          <b>{tr('Scanner une page')}</b><span>{tr('9 cartes d’un coup, en une photo de ton classeur.')}</span>
        </button>
        <button type="button" className="sc-big box" onClick={() => setScanning('sealed')}>
          <span className="sc-stage" aria-hidden><img src={BOX} alt="" /></span>
          <span className="sc-tx"><b>{tr('Scanner du scellé')}</b><span>{tr('Booster, display, coffret : vise la face avant.')}</span></span>
        </button>
      </div>
      <Scans />

      <section className="cs-sum mk-hero ad-hand">
        <h2>{tr('Chercher à la main')}</h2>
        <div className="chips mk-games">
          {favFirst(OPTIONS.filter(o => o.id !== 'autre'), o => o.id, favs).concat(OPTIONS.filter(o => o.id === 'autre')).map(o => (
            o.id === 'autre'
              ? <button key={o.id} className="chip-btn" aria-pressed={game === o.id} onClick={() => setGame(o.id)}>{tr(o.name)}</button>
              : <button key={o.id} className={'chip' + (game === o.id ? ' on' : '')} style={{ '--gc': gameColor(o.id) } as CSSProperties} onClick={() => setGame(o.id)}><GameMark game={o.id} name={o.name} /></button>
          ))}
        </div>

        {game === 'onepiece' ? (
          <div className="cs-next">
            <p>{tr("Pour ce jeu, le plus rapide est d'ouvrir l'extension et de cocher tes cartes dans le classeur.")}</p>
            <Link to="/jeux/onepiece" className="btn sm">{tr('Ouvrir les extensions')}</Link>
          </div>
        ) : game === 'autre' ? (
          <div className="cs-next">
            <p>{tr("Choisis le jeu, ouvre l'extension et coche tes cartes dans le classeur.")}</p>
            <Link to="/jeux" className="btn sm">{tr('Voir tous les jeux')}</Link>
          </div>
        ) : (
          <div className="search"><ISearch /><input className="field" aria-label={tr('Chercher une carte')} placeholder={({ pokemon: 'Dracaufeu', yugioh: 'Magicien Sombre', lorcana: 'Elsa', magic: 'Lightning Bolt' } as Record<GameId, string>)[game]} value={q} onChange={e => setQ(e.target.value)} /></div>
        )}
      </section>

      {!q.trim() && last.length > 0 && (
        <section className="stack" style={{ gap: 6 }}>
          <div className="sec-h"><h2>{tr('Derniers ajouts')}</h2><Link to="/collection" className="link small">{tr('Toutes mes cartes')}</Link></div>
          <div className="rail">
            {last.slice(0, 12).map(o => (
              <Link key={o.card.key} to={`/carte/${o.card.game}/${encodeURIComponent(o.card.setId)}/${encodeURIComponent(o.card.id)}`} className="mini">
                <div className="pic"><CardFace card={o.card} /></div>
                <span className="nm ellipsis">{o.card.name}</span>
                <span className="price-pill">{fmt(unitValue(o))}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
      {!q.trim() && <ImportBox />}

      {busy && <div className="cards-grid">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skel" style={{ aspectRatio: '63/88' }} />)}</div>}
      {res && !busy && res.length === 0 && <p className="muted small">{tr('Aucune carte trouvée. Essaie un autre nom.')}</p>}
      {res && res.length > 0 && (
        <div className="cards-grid">
          {res.map(c => {
            const qn = col.owned[c.key]?.qty ?? 0
            return (
              <button key={c.key} className={'slot' + (qn ? ' have' : '')} onClick={() => add(c)} aria-label={tr('Ajouter {c}', { c: c.name })}>
                <CardFace card={c} />
                {qn > 0 ? <span className="qty">×{qn}</span> : <span className="add"><IPlus /></span>}
                <span className="tag">{c.game === 'yugioh' ? c.number : `${c.setId.toUpperCase()} n° ${c.number}`}</span>
              </button>
            )
          })}
        </div>
      )}

      {scanning && <Scanner mode={scanning} game={canSearch(game) || game === 'onepiece' ? game : undefined} onClose={() => setScanning(null)} onSearch={name => { if (name) setQ(name) }} />}
    </div>
  )
}
