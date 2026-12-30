import { t as tr } from '../lib/i18n'
import { CardFace } from '../components/CardFace'
import { Scanner } from '../components/Scanner'
import { Scans } from '../components/Scans'
import type { ScanMode } from '../lib/scanTypes'
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { canSearch, JUMBO, JUMBO_SET, priceFor, searchCards } from '../lib/games'
import { askCards } from '../lib/nameSearch'
import { addCard, fmt, unitValue, useCollection } from '../lib/store'
import type { Card, GameId } from '../lib/types'
import { gameColor } from '../lib/games'
import { IBox, IPlus, IRight, IScan, ISearch } from '../components/Icons'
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

/** Neuf pochettes, pour la page de classeur */
const IGrid9 = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden><rect x="4" y="3" width="16" height="18" rx="2.5" /><path d="M9.33 3v18M14.67 3v18M4 9h16M4 15h16" /></svg>

export default function Add() {
  const col = useCollection()
  const favs = useFavGames()
  const last = Object.values(col.owned).sort((a, b) => b.addedAt - a.addedAt)
  const [game, setGame] = useStartGame(g => OPTIONS.some(o => o.id === g))
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(() => params.get('q') ?? '')
  const [res, setRes] = useState<Card[] | null>(null)
  const [busy, setBusy] = useState(false)
  const t = useRef<number | undefined>(undefined)

  useEffect(() => {
    window.clearTimeout(t.current)
    if (!canSearch(game) || q.trim().length < 2) { setRes(null); return }
    let live = true
    setBusy(true)
    t.current = window.setTimeout(() => {
      askCards(game, q).catch(() => [] as Card[]).then(l => {
        if (!live) return
        setRes(l); setBusy(false)
        // La même carte existe parfois en géante : on l'ajoute à la fin
        if (game === 'pokemon' && !JUMBO.test(q)) searchCards(game, q + ' jumbo').then(j => { if (live && j.length) setRes([...l, ...j.slice(0, 12)]) }).catch(() => {})
      })
    }, 350)
    return () => { live = false }
  }, [q, game])

  const [scanning, setScanning] = useState<ScanMode | null>(() => (params.has('scan') ? 'card' : null))
  // Venu d'un écran vide (?scan=1) : la caméra s'ouvre une fois, pas à chaque retour sur la page
  useEffect(() => { if (params.has('scan')) setParams(p => { p.delete('scan'); return p }, { replace: true }) }, [params, setParams])
  // « Mes scans » touché dans la caméra : on descend jusqu'à la liste
  const { hash } = useLocation()
  useEffect(() => { if (hash === '#scans' && !scanning) window.setTimeout(() => document.getElementById('scans')?.scrollIntoView({ block: 'center' }), 60) }, [hash, scanning])

  // La recherche par nom reste fermée tant qu'on ne la demande pas
  // Venu de la loupe (?nom=1) : elle est ouverte, prête à taper
  const asked = params.has('nom')
  const [byHand, setByHand] = useState(!!q || asked), hand = useRef<HTMLElement>(null)
  const byName = () => {
    // Dessinée tout de suite : l'iPhone n'ouvre le clavier que pendant l'appui
    flushSync(() => setByHand(true))
    hand.current?.querySelector('input')?.focus({ preventScroll: true })
    hand.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  useEffect(() => {
    if (!asked) return
    setByHand(true)
    setParams(p => { p.delete('nom'); return p }, { replace: true })
    window.setTimeout(() => { hand.current?.querySelector('input')?.focus({ preventScroll: true }); hand.current?.scrollIntoView({ block: 'center' }) }, 60)
  }, [asked, setParams])

  const add = async (c: Card) => {
    toast(tr('{c} ajoutée', { c: c.name }), { img: c.image })
    addCard(c, await priceFor(c))
  }

  return (
    <div className="stack fade-in" style={{ gap: 22 }}>
      <h1>{tr('Ajouter')}</h1>

      <div className="ad">
        <button type="button" className="ad-main" onClick={() => setScanning('card')}>
          <span className="ad-tx"><IScan /><b>{tr('Scanner une carte')}</b></span>
          <span className="ad-card" aria-hidden>{last[0] ? <CardFace card={last[0].card} /> : <img src={DEMO} alt="" />}</span>
        </button>
        <div className="ad-rows">
          <button type="button" onClick={() => setScanning('page')}><IGrid9 /><span><b>{tr('Une page de classeur')}</b><small>{tr('9 cartes en une photo')}</small></span><IRight /></button>
          <button type="button" onClick={() => setScanning('sealed')}><IBox /><span><b>{tr('Un booster ou un coffret')}</b><small>{tr('Vise la face avant')}</small></span><IRight /></button>
          <button type="button" aria-expanded={byHand} onClick={byName}><ISearch /><span><b>{tr('Chercher par nom')}</b><small>{tr('Sans caméra')}</small></span><IRight /></button>
        </div>
      </div>
      {byHand && (
      <section className="cs-sum mk-hero ad-hand" ref={hand}>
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
      )}

      <Scans />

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
                <span className="tag">{c.game === 'yugioh' ? c.number : `${c.setId === JUMBO_SET ? 'XXL' : c.setId.toUpperCase()}${c.number ? ` n° ${c.number}` : ''}`}</span>
              </button>
            )
          })}
        </div>
      )}

      {scanning && <Scanner mode={scanning} game={canSearch(game) || game === 'onepiece' ? game : undefined} onClose={() => setScanning(null)} onSearch={name => { if (name) { setQ(name); setByHand(true) } }} />}
    </div>
  )
}
