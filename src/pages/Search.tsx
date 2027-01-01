import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CardFace } from '../components/CardFace'
import { PackArt } from '../components/PackArt'
import { ISearch } from '../components/Icons'
import { GameMark } from '../components/Logos'
import { canFind, findCards, plain } from '../lib/cardSearch'
import { favFirst, useStartGame } from '../lib/favGames'
import { gameColor, gameMeta, gameName, pickGames } from '../lib/games'
import { t as tr } from '../lib/i18n'
import { isFr } from '../lib/frNames'
import { findProducts, loadProducts, type Product } from '../lib/products'
import { unitUrl } from '../lib/sealedUnits'
import { fmt, unitValue, useCollection } from '../lib/store'
import { useFavGames } from '../lib/sync'
import type { Card, GameId } from '../lib/types'

const cardUrl = (c: Card) => `/carte/${c.game}/${encodeURIComponent(c.setId)}/${encodeURIComponent(c.id)}`

/** La loupe : mes cartes, toutes les cartes et les produits d'un jeu, au même endroit. */
export default function Search() {
  const col = useCollection(), favs = useFavGames(), input = useRef<HTMLInputElement>(null)
  const [params, setParams] = useSearchParams()
  // Le texte vit ici et l'adresse suit : lu dans l'adresse, il perdait des lettres quand on tape vite
  const [q, setQ] = useState(() => params.get('q') ?? ''), want = q.trim()
  const write = (v: string) => { setQ(v); setParams(v ? { q: v } : {}, { replace: true }) }
  const games = favFirst(pickGames().filter(g => canFind(g.id)), g => g.id, favs)
  const [game, setGame] = useStartGame(g => canFind(g))
  const [cards, setCards] = useState<Card[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [got, setGot] = useState<{ game: GameId; list: Product[] } | null>(null)
  useEffect(() => { input.current?.focus({ preventScroll: true }) }, [])

  // Les résultats arrivent lot par lot ; une nouvelle lettre annule la recherche d'avant
  useEffect(() => {
    setCards(null)
    if (want.length < 2) { setBusy(false); return }
    const ac = new AbortController()
    setBusy(true)
    const id = window.setTimeout(() => {
      findCards(game, want, l => setCards(x => [...(x ?? []), ...l.filter(c => !x?.some(y => y.key === c.key))]), ac.signal, isFr())
        .catch(() => {}).finally(() => { if (!ac.signal.aborted) { setBusy(false); setCards(x => x ?? []) } })
    }, 350)
    return () => { window.clearTimeout(id); ac.abort() }
  }, [want, game])

  const asked = want.length >= 2, hasShop = !!gameMeta(game)?.tcg
  useEffect(() => {
    if (!asked || !hasShop || got?.game === game) return
    let live = true
    loadProducts(game).then(list => { if (live) setGot({ game, list }) }).catch(() => {})
    return () => { live = false }
  }, [asked, hasShop, game, got?.game])
  const products = useMemo(() => (asked && got?.game === game ? findProducts(got.list, want) : []), [asked, got, game, want])
  // Mes cartes : dans tous les jeux, tout de suite
  const mine = useMemo(() => {
    if (!asked) return []
    const words = plain(want).split(/\s+/)
    return Object.values(col.owned).filter(o => { const n = plain(`${o.card.name} ${o.card.en ?? ''} ${o.card.setName ?? ''} ${o.card.number ?? ''}`); return words.every(w => n.includes(w)) })
      .sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)).slice(0, 12)
  }, [asked, want, col.owned])
  const none = asked && !busy && cards?.length === 0 && !products.length && !mine.length

  return (
    <div className="stack fade-in sq" style={{ gap: 22 }}>
      <h1>{tr('Chercher')}</h1>
      <div className="stack" style={{ gap: 12 }}>
        <div className="search"><ISearch /><input ref={input} className="field" type="search" enterKeyHint="search" autoComplete="off" value={q} placeholder={tr('Une carte, un booster, un coffret…')} aria-label={tr('Chercher')}
          onChange={e => write(e.target.value)} /></div>
        <div className="chips mk-games" role="group" aria-label={tr('Jeu')}>
          {games.map(g => <button key={g.id} type="button" className={'chip' + (g.id === game ? ' on' : '')} aria-pressed={g.id === game} aria-label={g.name} style={{ '--gc': gameColor(g.id) } as CSSProperties} onClick={() => setGame(g.id)}><GameMark game={g.id} name={g.name} /></button>)}
        </div>
      </div>

      {mine.length > 0 && (
        <section className="stack" style={{ gap: 6 }}>
          <div className="sec-h"><h2>{tr('Dans ma collection')}</h2></div>
          <div className="rail">
            {mine.map(o => <Link key={o.card.key} to={cardUrl(o.card)} className="mini"><div className="pic"><CardFace card={o.card} /></div><span className="nm ellipsis">{o.card.name}</span><span className="price-pill">{fmt(unitValue(o))}</span></Link>)}
          </div>
        </section>
      )}
      {products.length > 0 && (
        <section className="stack" style={{ gap: 10 }}>
          <div className="sec-h"><h2>{tr('Produits')}</h2>{products.length > 2 && <Link to={`/produits/${game}?q=${encodeURIComponent(want)}`}>{tr('Tout voir')}</Link>}</div>
          <div className="rail">
            {products.slice(0, 8).map(p => <Link key={p.id} to={unitUrl(game, p.set, p.id)} className="mini sq-p"><span className="sb-pic">{p.image ? <img src={p.image} alt="" loading="lazy" draggable={false} /> : <PackArt game={game} cat={p.cat} name={p.name} />}</span><span className="nm">{p.name}</span></Link>)}
          </div>
        </section>
      )}
      {asked && (busy || !!cards?.length) && (
        <section className="stack" style={{ gap: 10 }}>
          <div className="sec-h"><h2>{tr('Cartes')}</h2><span className="muted small">{gameName(game)}</span></div>
          <div className="cards-grid">
            {cards?.map(c => <Link key={c.key} to={cardUrl(c)} className="sq-c"><span className="sq-pic"><CardFace card={c} /></span><b className="ellipsis">{c.name}</b><small className="muted ellipsis">{[c.setName ?? c.setId.toUpperCase(), c.number && `n° ${c.number}`].filter(Boolean).join(', ')}</small></Link>)}
            {busy && !cards?.length && Array.from({ length: 6 }, (_, i) => <div key={i} className="skel" style={{ aspectRatio: '63/88' }} />)}
          </div>
        </section>
      )}
      {none && <p className="muted small">{tr("Rien trouvé. Vérifie l'orthographe ou essaie le nom en anglais.")}</p>}
    </div>
  )
}
