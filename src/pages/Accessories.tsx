import { usePhone } from '../lib/usePhone'
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ACC_TYPES, accQuery, loadAccessories, mixed, type Acc, type AccType } from '../lib/accessories'
import { plain } from '../lib/cardSearch'
import { gameMeta } from '../lib/games'
import { t as tr } from '../lib/i18n'
import { fmt } from '../lib/store'
import type { GameId } from '../lib/types'
import { ISearch } from '../components/Icons'
import { buyLinks } from '../components/Lang'
import { GameLogo } from '../components/Logos'
import { Moving } from '../components/Moving'
import { VendorButtons } from '../components/Vendors'

type Sort = 'new' | 'cheap' | 'dear'
const STEP = 36
const BUDGETS: [string, number, number][] = [['Moins de 10 €', 0, 10], ['10 à 25 €', 10, 25], ['25 à 50 €', 25, 50], ['Plus de 50 €', 50, Infinity]]
const detail = (a: Acc) => [a.brand, a.count > 1 ? tr('lot de {n}', { n: a.count }) : '', a.note].filter(Boolean).join(', ')

/** La boutique des accessoires : sleeves, deck box, classeurs, tapis… avec leur photo, leur prix et où les acheter. */
export default function Accessories() {
  const phone = usePhone()
  const [params, setParams] = useSearchParams()
  const [all, setAll] = useState<Acc[] | null>(null)
  const [err, setErr] = useState(false)
  const type = ACC_TYPES.find(t => t[0] === params.get('type'))?.[0] ?? null
  const game = params.get('jeu') ?? '', brand = params.get('marque') ?? ''
  const [q, setQ] = useState(''), query = useDeferredValue(q)
  const [sort, setSort] = useState<Sort>('new')
  const [budget, setBudget] = useState('')
  const [n, setN] = useState(STEP)
  const load = () => { setErr(false); loadAccessories().then(setAll, () => setErr(true)) }
  useEffect(load, [])
  const go = (k: string, v: string | null) => setParams(p => { const x = new URLSearchParams(p); if (v) x.set(k, v); else x.delete(k); return x }, { replace: true })

  const list = useMemo(() => {
    const words = plain(query).split(/\s+/).filter(Boolean), b = budget === '' ? null : BUDGETS[+budget]
    const l = (all ?? []).filter(a => (!type || a.type === type) && (!game || (game === 'neutre' ? !a.game : a.game === game)) && (!brand || a.brand === brand)
      && (!b || (a.eur >= b[1] && a.eur < b[2])) && (!words.length || (t => words.every(w => t.includes(w)))(plain(`${a.name} ${a.en} ${a.brand} ${a.note} ${a.game ? gameMeta(a.game)?.name ?? '' : ''}`))))
    return sort === 'new' ? (type || game || brand || words.length ? l : mixed(l, l.length)) : [...l].sort((x, y) => (x.eur - y.eur) * (sort === 'cheap' ? 1 : -1))
  }, [all, type, game, brand, budget, query, sort])
  useEffect(() => { setN(STEP) }, [type, game, brand, budget, query, sort])

  const count = (k: (a: Acc) => string) => { const m = new Map<string, number>(); for (const a of all ?? []) if (!type || a.type === type) m.set(k(a), (m.get(k(a)) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1]).map(x => x[0]) }
  const games = useMemo(() => count(a => a.game).filter(Boolean) as GameId[], [all, type])
  const brands = useMemo(() => count(a => a.brand), [all, type])
  const band = useMemo(() => mixed((all ?? []).filter(a => a.type !== 'pages' && a.type !== 'loaders'), 26), [all])
  // Une photo différente pour chaque rayon : le premier produit neutre, sinon le premier tout court
  const faces = useMemo(() => Object.fromEntries(ACC_TYPES.map(([t]) => { const l = (all ?? []).filter(a => a.type === t); return [t, (l.find(a => a.game === 'pokemon') ?? l.find(a => !a.game) ?? l[0])?.img] })) as Record<AccType, string | undefined>, [all])

  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!end.current) return
    const io = new IntersectionObserver(x => { if (x[0].isIntersecting) setN(v => (v < list.length ? v + STEP : v)) }, { rootMargin: '900px' })
    io.observe(end.current)
    return () => io.disconnect()
  }, [list.length, n])
  const clean = !!(type || game || brand || budget || q)

  return (
    <div className="fade-in bq ac">
      <header className="bq-h">
        <div><Link to="/boutique" className="link small">{(phone ? tr('Retour') : tr('Retour au Marché'))}</Link><h1>{tr('Sleeves et accessoires')}</h1></div>
        <div className="search"><ISearch /><input className="field" value={q} onChange={e => setQ(e.target.value)} placeholder={tr('Dragon Shield noir, tapis Pikachu…')} aria-label={tr('Chercher un accessoire')} /></div>
      </header>

      {!clean && band.length > 0 && <Moving label={tr('Quelques accessoires')} seconds={90}>{band.map(a => <a key={a.id} href={`?type=${a.type}${a.game ? `&jeu=${a.game}` : ''}`} onClick={e => { e.preventDefault(); setParams(a.game ? { type: a.type, jeu: a.game } : { type: a.type }) }} title={a.name}><img src={a.img} alt={a.name} draggable={false} /></a>)}</Moving>}

      <div className="ac-types" role="group" aria-label={tr('Rayons')}>
        {ACC_TYPES.map(([t, name, use]) => (
          <button key={t} type="button" aria-pressed={type === t} onClick={() => go('type', type === t ? null : t)}>
            <span>{faces[t] && <img src={faces[t]} alt="" draggable={false} />}</span><b>{tr(name)}</b><small>{tr(use)}</small>
          </button>
        ))}
      </div>

      <div className="ac-games" role="group" aria-label={tr('Jeu')}>
        <button type="button" aria-pressed={!game} onClick={() => go('jeu', null)}>{tr('Tous les jeux')}</button>
        {games.map(g => <button key={g} type="button" aria-pressed={game === g} aria-label={gameMeta(g)?.name ?? g} onClick={() => go('jeu', game === g ? null : g)}><GameLogo game={g} /></button>)}
        <button type="button" aria-pressed={game === 'neutre'} onClick={() => go('jeu', game === 'neutre' ? null : 'neutre')}>{tr('Sans jeu dessus')}</button>
      </div>

      <div className="ac-bar">
        <p role="status">{all ? tr(list.length > 1 ? '{n} produits' : '{n} produit', { n: list.length.toLocaleString() }) : err ? '' : tr('Je remplis les rayons…')}{clean && <button className="link" onClick={() => { setParams({}, { replace: true }); setBudget(''); setQ('') }}>{tr('Tout effacer')}</button>}</p>
        <div>
          <select className="field" value={brand} onChange={e => go('marque', e.target.value || null)} aria-label={tr('Marque')}><option value="">{tr('Toutes les marques')}</option>{brands.map(b => <option key={b}>{b}</option>)}</select>
          <select className="field" value={budget} onChange={e => setBudget(e.target.value)} aria-label={tr('Prix')}><option value="">{tr('Tous les prix')}</option>{BUDGETS.map(([l], i) => <option key={l} value={i}>{tr(l)}</option>)}</select>
          <select className="field" value={sort} onChange={e => setSort(e.target.value as Sort)} aria-label={tr('Trier')}><option value="new">{tr('Plus récents')}</option><option value="cheap">{tr('Moins chers')}</option><option value="dear">{tr('Plus chers')}</option></select>
        </div>
      </div>

      {err && <div className="box stack"><p>{tr('Impossible de charger la boutique. Vérifie ta connexion et réessaie.')}</p><button className="btn" style={{ justifySelf: 'start' }} onClick={load}>{tr('Réessayer')}</button></div>}
      <div className="bq-grid ac-grid">
        {!all && !err && Array.from({ length: 8 }, (_, i) => <div key={i} className="skel" style={{ minHeight: 340, borderRadius: 20 }} />)}
        {list.slice(0, n).map(a => (
          <article key={a.id}>
            <div className="bq-pic"><img src={a.img} alt="" loading="lazy" draggable={false} /></div>
            <h3 title={a.name}>{a.name}</h3>
            <p>{detail(a)}</p>
            <div className="bq-p"><b className="num">{fmt(a.eur)}</b><small>{tr('prix constaté aux États-Unis')}</small></div>
            <div className="bq-a"><VendorButtons title={a.name} sub={detail(a)} pic={<img src={a.img} alt="" />} price={tr('{v}, prix du marché', { v: fmt(a.eur) })} links={buyLinks(a.game as GameId, accQuery(a), undefined, '', a.id, { sealed: true, en: accQuery(a) })} /></div>
          </article>
        ))}
      </div>
      {all && !list.length && <p className="muted">{tr('Rien dans ce rayon avec ces filtres.')}</p>}
      <div ref={end} />
      <p className="muted tiny">{tr('Cardora ne vend rien : chaque site s’ouvre avec la recherche déjà faite. Les prix sont ceux des États-Unis, convertis en euros : compare avec les boutiques françaises.')}</p>
    </div>
  )
}

/** Au Marché : la bande d'accessoires qui défile, et l'entrée de leur boutique. */
export function AccessoriesBand({ game }: { game: GameId }) {
  const [list, setList] = useState<Acc[]>([])
  useEffect(() => { let live = true; loadAccessories().then(l => { if (live) { const mine = l.filter(a => a.game === game && a.type !== 'pages'); setList(mixed(mine.length > 11 ? mine : l.filter(a => !a.game), 20)) } }, () => {}); return () => { live = false } }, [game])
  if (!list.length) return null
  return (
    <section className="stack" style={{ gap: 14, minWidth: 0 }}>
      <div className="sec-h"><h2>{tr('Sleeves et accessoires')}</h2><Link className="btn sm" to="/boutique/accessoires">{tr('Voir les accessoires')}</Link></div>
      <Moving label={tr('Quelques accessoires')} seconds={75}>{list.map(a => <Link key={a.id} to={`/boutique/accessoires?type=${a.type}${a.game ? `&jeu=${a.game}` : ''}`} title={a.name}><img src={a.img} alt={a.name} draggable={false} /></Link>)}</Moving>
    </section>
  )
}
