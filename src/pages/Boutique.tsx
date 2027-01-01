import { usePhone } from '../lib/usePhone'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { boxKind, boxPic, boxSoon, frBoxes, type BoxKind } from '../lib/frBoxes'
import { isFr, usOnly } from '../lib/frNames'
import { gameMeta, pickGames } from '../lib/games'
import { plain } from '../lib/cardSearch'
import { namer, type KindId, type Namer } from '../lib/sealedSearch'
import { fmt, guessKind, saveSealed, toEur, useCollection, type Sealed } from '../lib/store'
import { useFavGames } from '../lib/sync'
import { tcgSealed, tcgSealedPrice, tcgSets } from '../lib/tcg'
import type { Price, GameId, SetInfo } from '../lib/types'
import { toast } from '../lib/toast'
import { ISearch } from '../components/Icons'
import { buyLinks, frFirst } from '../components/Lang'
import { GameLogo } from '../components/Logos'
import { SealedLook } from '../components/SealedLook'
import { VendorButtons } from '../components/Vendors'

type Kind = BoxKind | KindId
/** Un produit en rayon. price : undefined = on le cherche, null = inconnu. */
type Prod = { id: string; name: string; sub: string; img: string; small?: string; kind: Kind; soon: boolean; rank: number; price: number | null | undefined; src?: string; setName: string; en?: string; q: string; us: boolean; /** Le prix vient de Cardmarket */ eu?: boolean; ext?: string }
type Sort = 'new' | 'cheap' | 'dear'

const NAMES: Record<Kind, string> = { etb: 'Coffrets Dresseur d’élite', collection: 'Collections', boite: 'Boîtes en métal', lot: 'Lots de boosters', deck: 'Decks', display: 'Displays', booster: 'Boosters', coffret: 'Coffrets', autre: 'Autres' } as Record<Kind, string>
const ORDER = ['etb', 'coffret', 'collection', 'display', 'booster', 'lot', 'boite', 'deck'] as Kind[]
const BUDGETS: [string, number, number][] = [['Moins de 30 €', 0, 30], ['30 à 60 €', 30, 60], ['60 à 150 €', 60, 150], ['Plus de 150 €', 150, Infinity]]
const gamesNow = () => pickGames().filter(g => g.tcg)
const STEP = 24
const euros = (p?: Price | null) => { const v = toEur(p); return v != null ? Math.round(v * 100) / 100 : null }

/** La grande boutique : tous les produits scellés d'un jeu, avec leurs rayons, les prix, le tri et la recherche. */
export default function Boutique() {
  const phone = usePhone()
  const GAMES = gamesNow()
  const [params, setParams] = useSearchParams()
  const favs = useFavGames(), col = useCollection()
  const game = (GAMES.find(g => g.id === params.get('jeu'))?.id ?? GAMES.find(g => favs.includes(g.id))?.id ?? 'pokemon') as GameId
  const ext = params.get('ext')
  const kind = (params.get('type') ?? 'all') as Kind | 'all'
  const [prods, setProds] = useState<Prod[]>([])
  const [left, setLeft] = useState<SetInfo[] | null>(null) // extensions pas encore rangées en rayon
  const [busy, setBusy] = useState(true)
  const [err, setErr] = useState(false)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>('new')
  const [budget, setBudget] = useState<number | null>(null)
  const [soonOk, setSoonOk] = useState(true)
  const [n, setN] = useState(STEP)
  const nameIt = useRef<Namer | null>(null)
  const turn = useRef(0)
  const french = game === 'pokemon' && isFr()
  const go = (k: string, v: string | null) => setParams(p => { const x = new URLSearchParams(p); if (v) x.set(k, v); else x.delete(k); if (k === 'jeu') { x.delete('ext'); x.delete('type') } return x }, { replace: true })

  // Le début : les coffrets français pour Pokémon, puis les extensions de la plus récente à la plus ancienne
  useEffect(() => {
    const me = ++turn.current
    const live = () => me === turn.current
    setProds([]); setLeft(null); setBusy(true); setErr(false); setN(STEP); nameIt.current = null
    ;(async () => {
      const cat = gameMeta(game)!.tcg!
      const boxes = french && !ext ? await frBoxes().catch(() => []) : []
      if (!live()) return
      const first: Prod[] = boxes.map((b, i) => ({ id: b.src ? `tcg-${b.src.split('/')[2]}` : `fr-${b.u}`, name: b.n, sub: [b.d.replace(/^1e /, '1er '), b.b > 1 && b.b < 40 ? tr('{n} boosters', { n: b.b }) : ''].filter(Boolean).join(', '), img: boxPic(b), kind: boxKind(b.n), soon: boxSoon(b.d), rank: i, price: b.src ? undefined : null, src: b.src || undefined, setName: '', q: b.n.replace(/[–|]/g, ' ').replace(/\s+/g, ' '), us: true }))
      setProds(first)
      // Leurs prix, six à la fois
      const todo = first.filter(p => p.src)
      Array.from({ length: 6 }, async () => { for (let p = todo.shift(); p && live(); p = todo.shift()) { const got = await tcgSealedPrice(p.src!).catch(() => null), v = toEur(got), id = p.id; if (live()) setProds(l => l.map(x => (x.id === id && x.us ? { ...x, price: v, eu: got?.currency === 'EUR' } : x))) } })
      const [sets, nm] = await Promise.all([tcgSets(cat), namer(game, isFr())])
      if (!live()) return
      nameIt.current = nm
      const limit = new Date(Date.now() + 120 * 864e5).toISOString().slice(0, 10)
      setLeft(sets.filter(s => (ext ? s.id === ext : (s.date ?? '') <= limit)).sort((a, b) => Number(b.id) - Number(a.id)))
      setBusy(false)
    })().catch(() => { if (live()) { setErr(true); setBusy(false) } })
  }, [game, ext, french])

  const words = plain(q).split(/\s+/).filter(Boolean)
  const list = useMemo(() => {
    const b = budget == null ? null : BUDGETS[budget]
    const l = prods.filter(p => (kind === 'all' || p.kind === kind) && (soonOk || !p.soon) && (!b || (p.price != null && p.price >= b[1] && p.price < b[2])) && words.every(w => plain(`${p.name} ${p.setName} ${p.en ?? ''}`).includes(w)))
    if (sort === 'new') return l.sort((a, b) => Number(a.soon) - Number(b.soon) || a.rank - b.rank)
    const d = sort === 'cheap' ? 1 : -1
    return l.sort((a, b) => Number(a.price == null) - Number(b.price == null) || ((a.price ?? 0) - (b.price ?? 0)) * d)
  }, [prods, kind, budget, soonOk, sort, q])

  // On range quatre extensions de plus tant que le rayon demandé n'est pas assez rempli
  useEffect(() => {
    if (busy || !left?.length || !nameIt.current || list.length >= n + STEP) return
    const me = turn.current, nm = nameIt.current, part = left.slice(0, 4), cat = gameMeta(game)!.tcg!
    setBusy(true)
    Promise.all(part.map(s => tcgSealed(cat, s.id).then(l => l.filter(x => x.image && !/\bcode card\b/i.test(x.name) && !(isFr() && usOnly(x.name))).map(x => ({ x, s })), () => []))).then(all => {
      if (me !== turn.current) return
      setProds(old => {
        const seen = new Set(old.map(p => p.id))
        const more = all.flat().map(({ x, s }): Prod => {
          const it = nm.item(x, s)
          return { id: `tcg-${x.id}`, name: it.name, sub: it.setName, setName: it.setName, img: x.image.replace('_400w', '_in_1000x1000'), small: x.image, kind: it.kind, soon: !!s.soon, rank: 1e6 - Number(s.id) + 200, price: euros(x.price), src: x.src, en: x.name.replace(/\s*\[.*?\]\s*/g, ' ').trim(), q: it.q, us: false, ext: s.id }
        // Pokémon en français : les coffrets viennent de la galerie française, on ne complète qu'avec les boosters et les displays
        }).filter(p => !seen.has(p.id) && (!french || !!ext || p.kind === 'booster' || p.kind === 'display'))
        return more.length ? [...old, ...more] : old
      })
      setLeft(l => (l ?? []).slice(part.length)); setBusy(false)
    })
  }, [busy, left, list.length, n, game, french, ext])

  // Le bas de page approche : on sort la suite
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const e = end.current
    if (!e) return
    const io = new IntersectionObserver(x => { if (x[0].isIntersecting) setN(v => (v < list.length ? v + STEP : v)) }, { rootMargin: '900px' })
    io.observe(e)
    return () => io.disconnect()
  }, [list.length, n])
  useEffect(() => { setN(STEP) }, [kind, budget, soonOk, sort, q])

  const mine = new Set((col.sealed ?? []).map(x => x.id))
  const asSealed = (p: Prod): Sealed => ({ id: p.id, game, kind: guessKind(p.en ?? p.name), name: p.name, setName: p.setName, qty: 1, buy: null, value: p.price ?? null, valueAt: p.price != null ? Date.now() : null, addedAt: Date.now(), image: p.small ?? p.img, src: p.src })
  const add = (p: Prod) => { saveSealed(asSealed(p)); toast(tr('Ajouté à ton scellé'), { img: p.small ?? p.img }) }
  const kinds = ORDER.filter(k => k === kind || prods.some(p => p.kind === k))
  const loading = busy || !!left?.length
  const clean = kind !== 'all' || budget != null || !soonOk || !!q || !!ext

  return (
    <div className="fade-in bq">
      <header className="bq-h">
        <div><Link to="/boutique" className="link small">{(phone ? tr('Retour') : tr('Retour au Marché'))}</Link><h1>{tr('La boutique')}</h1></div>
        <div className="search"><ISearch /><input className="field" value={q} onChange={e => setQ(e.target.value)} placeholder={tr('Un coffret, un booster, une extension…')} aria-label={tr('Chercher dans la boutique')} /></div>
      </header>
      <nav className="bq-games" aria-label={tr('Jeu')}>
        {[...GAMES].sort((a, b) => Number(favs.includes(b.id)) - Number(favs.includes(a.id))).map(g => <button key={g.id} className={g.id === game ? 'on' : ''} aria-pressed={g.id === game} aria-label={g.name} onClick={() => go('jeu', g.id)}><GameLogo game={g.id} name={g.name} />{g.id === 'pokemonjp' && <small>{tr('Japon')}</small>}</button>)}
      </nav>
      <div className="bq-body">
        <aside className="bq-side">
          <div role="group" aria-label={tr('Type de produit')}><h2>{tr('Rayons')}</h2>
            {(['all', ...kinds] as (Kind | 'all')[]).map(k => <button key={k} className={'bq-f' + (kind === k ? ' on' : '')} aria-pressed={kind === k} onClick={() => go('type', k === 'all' ? null : k)}>{k === 'all' ? tr('Tout') : tr(NAMES[k])}</button>)}</div>
          <div role="group" aria-label={tr('Prix')}><h2>{tr('Prix')}</h2>
            {BUDGETS.map(([l], i) => <button key={l} className={'bq-f' + (budget === i ? ' on' : '')} aria-pressed={budget === i} onClick={() => setBudget(b => (b === i ? null : i))}>{tr(l)}</button>)}</div>
          <label className="bq-soon"><input type="checkbox" checked={soonOk} onChange={e => setSoonOk(e.target.checked)} />{tr('Montrer ce qui sort bientôt')}</label>
        </aside>
        <section className="bq-main">
          <div className="bq-bar">
            <p role="status">{ext && prods[0]?.setName ? <b>{prods[0].setName} </b> : null}<span className="muted">{loading && !list.length ? tr('Je remplis les rayons…') : tr('{n} produits', { n: `${list.length}${left?.length ? '+' : ''}` })}</span>{clean && <button className="link small" onClick={() => { setQ(''); setBudget(null); setSoonOk(true); setParams({ jeu: game }, { replace: true }) }}>{tr('Tout remettre')}</button>}</p>
            <div className="chips" role="group" aria-label={tr('Trier')}>{([['new', 'Plus récents'], ['cheap', 'Moins chers'], ['dear', 'Plus chers']] as const).map(([k, l]) => <button key={k} className="chip-btn" aria-pressed={sort === k} onClick={() => setSort(k)}>{tr(l)}</button>)}</div>
          </div>
          {err && <p className="down small">{tr('Impossible de charger la boutique. Vérifie ta connexion et réessaie.')}</p>}
          <div className={'bq-grid' + (french && !ext ? ' fr' : '')}>
            {list.slice(0, n).map(p => {
              const have = mine.has(p.id)
              const shop = { title: p.name, sub: p.sub, pic: <img src={p.small ?? p.img} alt="" />, price: p.price != null && tr('{v}, prix du marché', { v: fmt(p.price) }), links: buyLinks(game, p.q, frFirst(game), '', p.src?.split('/')[2], { sealed: true, en: p.en }) }
              const mineBtn = (cls = 'btn sm ghost') => <button className={cls} disabled={have} onClick={() => add(p)}>{have ? tr('Dans mon scellé') : tr('Je l’ai')}</button>
              return (
                <article key={p.id}>
                  <SealedLook x={asSealed(p)} className={'bq-pic' + (p.us && french ? ' wide' : '')} {...shop} action={mineBtn(have ? 'btn' : 'btn primary')}><img src={p.img} alt="" loading="lazy" draggable={false} onError={e => { if (p.small && e.currentTarget.src !== p.small) e.currentTarget.src = p.small }} />{p.soon && <em>{tr('Bientôt')}</em>}</SealedLook>
                  <h3 title={p.name}>{p.name}</h3>
                  <p className="ellipsis">{p.sub}</p>
                  <div className="bq-p">{p.price != null ? <><b className="num">{fmt(p.price)}</b><small>{p.us && french && !p.eu ? tr('prix constaté aux États-Unis') : tr('prix du marché')}</small></> : <small>{p.price === undefined ? tr('Prix…') : tr('Compare chez les vendeurs')}</small>}</div>
                  <div className="bq-a">
                    <VendorButtons {...shop} />
                    {mineBtn()}
                  </div>
                </article>
              )
            })}
            {loading && list.length < n && Array.from({ length: 6 }, (_, i) => <div key={i} className="skel" style={{ minHeight: 360, borderRadius: 20 }} />)}
          </div>
          {!loading && !list.length && !err && <p className="muted">{tr('Rien dans ce rayon avec ces filtres.')}</p>}
          <div ref={end} />
          <p className="muted tiny">{tr('Cardora ne vend rien : chaque site s’ouvre avec la recherche déjà faite. Vérifie la langue et l’état avant de payer.')}</p>
        </section>
      </div>
    </div>
  )
}
