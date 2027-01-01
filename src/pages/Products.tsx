import { useTitle } from '../lib/title'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { IBack, ICheck, ISearch } from '../components/Icons'
import { GameLogo } from '../components/Logos'
import { PackArt } from '../components/PackArt'
import { gameMeta, gameName, pickGames } from '../lib/games'
import { loc, t as tr, tn, useAppLang } from '../lib/i18n'
import { CATS, catLabel, findElsewhere, findProducts, loadProducts, type CatId, type Product } from '../lib/products'
import { unitUrl } from '../lib/sealedUnits'
import { useCollection } from '../lib/store'
import { useFavGames } from '../lib/sync'
import type { GameId } from '../lib/types'
import '../product.css'

const STEP = 48, MORE = 6
const wide = (p: Product) => p.image.includes('pokemon.com')
/** La photo d'une catégorie : un produit récent déjà sorti, détouré sur blanc, sinon le premier qui a une photo. */
const face = (l: Product[]) => { const t = new Date().toISOString().slice(0, 10), pic = l.filter(p => p.image); return pic.find(p => !wide(p) && p.date && p.date <= t) ?? pic.find(p => !wide(p)) ?? pic[0] }

/** Le catalogue des produits fermés : une grande case par catégorie, puis une photo et un nom par produit. Le prix est sur la fiche. */
export default function Products() {
  useAppLang()
  const { game: asked, cat } = useParams() as { game?: GameId; cat?: CatId }
  const [params, setParams] = useSearchParams()
  // Le texte vit ici et l'adresse suit : lu dans l'adresse, il perdait des lettres quand on tape vite
  const [q, setQ] = useState(() => params.get('q') ?? '')
  useEffect(() => { setQ(new URLSearchParams(location.search).get('q') ?? '') }, [asked, cat])
  const write = (v: string) => { setQ(v); setParams(v ? { q: v } : {}, { replace: true }) }
  const nav = useNavigate(), favs = useFavGames()
  const games = pickGames().filter(g => g.tcg)
  const game = (asked && gameMeta(asked)?.tcg ? asked : games.find(g => favs.includes(g.id))?.id ?? 'pokemon') as GameId
  const mine = new Set((useCollection().sealed ?? []).map(x => x.id))
  const [got, setGot] = useState<{ game: GameId; list: Product[] } | null>(null)
  const [err, setErr] = useState(false)
  useEffect(() => {
    let live = true
    setErr(false)
    loadProducts(game).then(list => { if (live) setGot({ game, list }) }).catch(() => { if (live) setErr(true) })
    return () => { live = false }
  }, [game])
  const all = got?.game === game ? got.list : null
  const groups = useMemo(() => CATS.map(([id]) => ({ id, list: (all ?? []).filter(p => p.cat === id) })).filter(g => g.list.length), [all])
  const list = useMemo(() => findProducts(cat ? (all ?? []).filter(p => p.cat === cat) : all ?? [], q), [all, cat, q])
  const showList = !!cat || !!q.trim()

  // Le mot cherché est peut-être dans un autre jeu : on regarde partout, sans gêner la frappe
  const word = q.trim(), [far, setFar] = useState<{ q: string; done: boolean; by: Partial<Record<GameId, Product[]>> }>({ q: '', done: true, by: {} })
  useEffect(() => {
    if (word.length < 2) return
    let live = true
    const t = setTimeout(() => {
      setFar({ q: word, done: false, by: {} })
      void findElsewhere(pickGames().filter(g => g.tcg && g.id !== game).map(g => g.id), word, (g, l) => { if (live) setFar(f => ({ ...f, by: { ...f.by, [g]: l } })) })
        .then(() => { if (live) setFar(f => ({ ...f, done: true })) })
    }, 250)
    return () => { live = false; clearTimeout(t) }
  }, [word, game])
  const fresh = word.length >= 2 && far.q === word
  const others = fresh ? games.filter(g => g.id !== game && far.by[g.id]) : []
  const wait = word.length >= 2 && !(fresh && far.done)
  const tile = (p: Product, g: GameId) => (
    <Link key={p.id} to={unitUrl(g, p.set, p.id)} className="sb-c">
      <span className="sb-pic">{p.image ? <img src={p.image} className={wide(p) ? 'wide' : undefined} alt="" loading="lazy" draggable={false} /> : <PackArt game={g} cat={p.cat} name={p.name} />}{p.ids.some(i => mine.has(`tcg-${i}`)) && <em title={tr('Dans mon scellé')}><ICheck /></em>}</span>
      <span className="sb-n" title={p.name}>{p.name}</span>
    </Link>
  )

  // La suite sort quand le bas de page approche
  const [n, setN] = useState(STEP), end = useRef<HTMLDivElement>(null)
  useEffect(() => { setN(STEP) }, [game, cat, q])
  useEffect(() => {
    const e = end.current
    if (!e) return
    const io = new IntersectionObserver(x => { if (x[0].isIntersecting) setN(v => v + STEP) }, { rootMargin: '900px' })
    io.observe(e)
    return () => io.disconnect()
  }, [showList, all, n])
  useEffect(() => { window.scrollTo(0, 0) }, [game, cat])

  const known = !cat || CATS.some(c => c[0] === cat)
  useTitle(asked && `${cat && known ? tr(catLabel(cat, game)) : tr('Produits')}, ${gameName(game)}`)
  const total = (k: number) => tn(k, '{n} produit', '{n} produits').replace(String(k), k.toLocaleString(loc()))

  return (
    <div className="stack fade-in pdx" style={{ gap: 18 }}>
      {cat && <button className="back" onClick={() => nav(`/produits/${game}`)}><IBack />{tr('Tous les produits')}</button>}
      <header className="pdx-h">
        <h1>{cat && known ? tr(catLabel(cat, game)) : tr('Produits')}</h1>
        {all && !(wait && !list.length) && <p className="muted">{cat ? `${gameName(game)}, ${total(list.length)}` : total(showList ? list.length + others.reduce((n, g) => n + far.by[g.id]!.length, 0) : all.length)}</p>}
      </header>
      {!cat && (
        <nav className="pdx-games" aria-label={tr('Jeu')}>
          {games.map(g => <Link key={g.id} to={`/produits/${g.id}`} replace className={g.id === game ? 'on' : ''} aria-current={g.id === game ? 'true' : undefined} aria-label={g.name}><GameLogo game={g.id} name={g.name} /></Link>)}
        </nav>
      )}
      <div className="search">
        <ISearch />
        <input className="field" value={q} onChange={e => write(e.target.value)} placeholder={tr('Chercher un produit')} aria-label={tr('Chercher un produit')} />
      </div>
      {err && <p className="down small">{tr('Impossible de charger les produits. Vérifie ta connexion et réessaie.')}</p>}
      {!all && !err && <div className={showList ? 'sb-grid' : 'pdx-cats'}>{Array.from({ length: 8 }, (_, i) => <div key={i} className="skel" style={{ height: 190 }} />)}</div>}

      {all && !showList && (
        <ul className="pdx-cats">
          {groups.map(g => {
            const p = face(g.list)
            return (
              <li key={g.id}><Link to={`/produits/${game}/${g.id}`}>
                {p && <img src={p.image} alt="" draggable={false} />}
                <span><b>{tr(catLabel(g.id, game))}</b><small>{total(g.list.length)}</small></span>
              </Link></li>
            )
          })}
        </ul>
      )}
      {all && showList && (list.length ? (
        <>
          <div className="sb-grid pdx-grid">
            {list.slice(0, n).map(p => tile(p, game))}
          </div>
          {list.length > n && <div ref={end} aria-hidden style={{ height: 1 }} />}
        </>
      ) : wait ? <div className="sb-grid">{Array.from({ length: 4 }, (_, i) => <div key={i} className="skel" style={{ height: 190 }} />)}</div>
        : !others.length && <p className="muted small empty">{tr('Aucun produit ne correspond. Essaie un autre mot.')}</p>)}
      {all && others.map(g => (
        <section key={g.id} className="pdx-far">
          <header><h2>{g.name}</h2>{far.by[g.id]!.length > MORE && <Link to={`/produits/${g.id}?q=${encodeURIComponent(word)}`} className="link">{tr('Tout voir')}</Link>}</header>
          <div className="sb-grid pdx-grid">{far.by[g.id]!.slice(0, MORE).map(p => tile(p, g.id))}</div>
        </section>
      ))}
    </div>
  )
}
