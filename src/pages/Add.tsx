import { t as tr } from '../lib/i18n'
import { CardFace } from '../components/CardFace'
import { Scanner } from '../components/Scanner'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { canSearch, priceFor, searchCards } from '../lib/games'
import { addCard, useCollection } from '../lib/store'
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

export default function Add() {
  const col = useCollection()
  const favs = useFavGames()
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

  const [scanning, setScanning] = useState<'card' | 'page' | null>(null)

  const add = async (c: Card) => {
    toast(tr('{c} ajoutée', { c: c.name }), { img: c.image })
    addCard(c, await priceFor(c))
  }

  return (
    <div className="stack fade-in" style={{ gap: 16 }}>
      <div className="stack" style={{ gap: 6 }}>
        <h1>{tr('Ajouter une carte')}</h1>
        <p className="muted small">{tr('Scanne ta carte, ou tape son nom et touche-la.')} <Link to="/investir/scelle?voir=nouveau" className="link">{tr('Un booster, un display, un coffret ? Ajoute-le au scellé.')}</Link></p>
      </div>

      <button type="button" className="add-scan" onClick={() => setScanning('card')}>
        <span className="add-scan-ico" aria-hidden>
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /><rect x="8.5" y="7" width="7" height="10" rx="1.2" /></svg>
        </span>
        <span className="add-scan-txt"><b>{tr('Scanner une carte')}</b><span>{tr('Vise ta carte avec la caméra, Cardora la reconnaît.')}</span></span>
      </button>
      <button type="button" className="add-scan add-page" onClick={() => setScanning('page')}>
        <span className="add-scan-ico" aria-hidden>
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M9.3 3v18M14.7 3v18M4 9h16M4 15h16" /></svg>
        </span>
        <span className="add-scan-txt"><b>{tr('Scanner une page')}</b><span>{tr('9 cartes d’un coup, en une photo de ton classeur.')}</span></span>
      </button>
      <p className="small muted" style={{ marginTop: -6 }}>{tr('Les cartes scannées reçoivent le badge « Scannée ».')}</p>

      <h2 style={{ fontSize: 18, marginTop: 8 }}>{tr('Chercher à la main')}</h2>
      <div className="chips">
        {favFirst(OPTIONS.filter(o => o.id !== 'autre'), o => o.id, favs).concat(OPTIONS.filter(o => o.id === 'autre')).map(o => (
          <button key={o.id} className={'chip' + (game === o.id ? ' on' : '')} style={{ '--gc': gameColor(o.id) } as CSSProperties} onClick={() => setGame(o.id)}>{o.id === 'autre' ? tr(o.name) : <GameMark game={o.id} name={o.name} />}</button>
        ))}
      </div>

      {game === 'onepiece' ? (
        <div className="box stack">
          <p className="small">{tr("Pour ce jeu, le plus rapide est d'ouvrir l'extension et de cocher tes cartes dans le classeur.")}</p>
          <Link to="/jeux/onepiece" className="btn primary">{tr('Ouvrir les extensions')}</Link>
        </div>
      ) : game === 'autre' ? (
        <div className="box stack">
          <p className="small">{tr("Choisis le jeu, ouvre l'extension et coche tes cartes dans le classeur.")}</p>
          <Link to="/jeux" className="btn primary">{tr('Voir tous les jeux')}</Link>
        </div>
      ) : (
        <div className="search"><ISearch /><input className="field" placeholder={({ pokemon: 'Dracaufeu', yugioh: 'Magicien Sombre', lorcana: 'Elsa', magic: 'Lightning Bolt' } as Record<GameId, string>)[game]} value={q} onChange={e => setQ(e.target.value)} /></div>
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
