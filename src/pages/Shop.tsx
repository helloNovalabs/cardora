import { Deals } from '../components/Deals'
import { Fold } from '../components/Fold'
import { usePhone } from '../lib/usePhone'
import { AccessoriesBand } from './Accessories'
import { FrBoxes } from '../components/FrBoxes'
import { dayMonth, getAppLang, t as tr } from '../lib/i18n'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ShareTiles } from '../components/ShareTiles'
import { pickGames, gameColor, gameMeta } from '../lib/games'
import { tcgSealed, tcgSets } from '../lib/tcg'
import { findSealed, namer, type Item, type KindId, type Namer } from '../lib/sealedSearch'
import { isFr, loadMons, numberIn, rarityLabel, usOnly, variantFr } from '../lib/frNames'
import { SealedLook } from '../components/SealedLook'
import { VendorButtons } from '../components/Vendors'
import { canSearch, isTcgOnly, priceFor } from '../lib/games'
import { applyFilters, canFind, findCards, nameSuggestions, setRanks, type Filters } from '../lib/cardSearch'
import { LangMenu } from '../components/LangMenu'
import { VerdictPill } from '../components/PriceVerdict'
import { BoughtButton } from '../components/PurchaseSheet'
import { LangPicker, buyLang, buyLinks, cardLinks, frFirst } from '../components/Lang'
import { CardFace } from '../components/CardFace'
import { GameTop, MarketIndex, MarketTrends, SetTrends } from '../components/Market'
import { IBox, ICal, ICards, IChart, IChevron, ISearch, ITag } from '../components/Icons'
import { Upcoming } from '../components/Upcoming'
import { useSetName } from '../lib/setNames'
import { favFirst, useStartGame } from '../lib/favGames'
import { useFavGames } from '../lib/sync'
import { toEur, counted, livePrice } from '../lib/store'
import type { Card, Price } from '../lib/types'
import { fmt, getState, guessKind, saveSealed, setWishPrice, useCollection, type Sealed, type Wish } from '../lib/store'
import type { GameId, SetInfo } from '../lib/types'
import { toast } from '../lib/toast'
import { SetMark } from '../components/Marks'
import { GameLogo, GameMark } from '../components/Logos'

const MAIN: GameId[] = ['pokemon', 'onepiece', 'lorcana', 'magic', 'yugioh', 'riftbound']
const others = () => pickGames().filter(g => g.tcg && !MAIN.includes(g.id))
/** Les rayons de la boutique (les cartes à l'unité n'apparaissent que dans une recherche). */
const KINDS: [KindId | 'all' | 'card', string][] = [['all', 'Tout'], ['card', 'Cartes'], ['booster', 'Boosters'], ['display', 'Displays'], ['coffret', 'Coffrets'], ['deck', 'Decks']]
const RANK: Record<KindId, number> = { display: 0, coffret: 1, booster: 2, deck: 3 }
const isCase = (n: string) => /\bcase\b/i.test(n) || (/\bdisplay\b/i.test(n) && !/booster display/i.test(n))
/** L'ordre d'une boutique : displays, coffrets, boosters, decks ; les cartons entiers (pour les revendeurs) à la fin. */
const byShelf = (a: Item, b: Item) => Number(isCase(a.x.name)) - Number(isCase(b.x.name)) || RANK[a.kind] - RANK[b.kind] || (b.x.price?.value ?? 0) - (a.x.price?.value ?? 0)

const when = (d?: string) => (d ? `${dayMonth(d)}${getAppLang() === 'en' ? ',' : ''} ${d.slice(0, 4)}` : '')

type Shelf = { set: SetInfo; items: Item[] }

/** Écart entre le prix du moment et la cible, en % (négatif ou nul = à ton prix). */
const gap = (w: Wish) => { const p = livePrice(w.price); return w.target != null && p != null ? ((p - w.target) / w.target) * 100 : Infinity }
const cardUrl = (c: Card) => `/carte/${c.game}/${encodeURIComponent(c.setId)}/${encodeURIComponent(c.id)}`

/** Mes envies en haut du Marché : prix du moment, ma cible, et les vendeurs où la chercher. */
function WishShelf({ wishes, budget }: { wishes: Wish[]; budget: number | null }) {
  // Le prix du moment de chaque envie (enregistré, comme sur la page Envies)
  useEffect(() => { for (const w of Object.values(getState().wish ?? {})) priceFor(w.card).then(p => { if (p) setWishPrice(w.card.key, p) }).catch(() => {}) }, [])
  // D'abord celles à ton prix, puis les plus proches de ta cible, puis les plus récentes
  const list = [...wishes].sort((a, b) => (gap(a) <= 0 ? 0 : 1) - (gap(b) <= 0 ? 0 : 1) || gap(a) - gap(b) || b.addedAt - a.addedAt)
  const hits = list.filter(w => gap(w) <= 0).length
  const setName = useSetName(list.map(w => w.card))
  const total = wishes.reduce((n, w) => n + (counted(w.price) ?? 0), 0)
  return (
    <section className="stack" style={{ gap: 10 }}>
      <div className="sec-h">
        <div className="row" style={{ gap: 10, alignItems: 'baseline' }}><h2>{tr('Mes envies')}</h2>
        <span className={'small ' + (hits ? 'up' : 'muted')}>{hits ? tr('{n} à ton prix', { n: hits }) : `${list.length} ${tr(list.length > 1 ? 'cartes' : 'carte')}`}</span></div>
        <span className="row" style={{ gap: 14, alignItems: 'baseline' }}><span className="muted small">{budget ? tr('Total {x}, budget {y}', { x: fmt(total), y: fmt(budget) }) : tr('Total {x}', { x: fmt(total) })}</span><Link to="/envies" className="link">{tr('Toutes mes envies')}</Link></span>
      </div>
      <div className="shop-grid hunt-wish">
        {list.slice(0, 5).map(w => {
          const c = w.card, p = toEur(w.price), g = gap(w), hit = g <= 0
          return (
            <article key={c.key} className={'prod hunt-card' + (hit ? ' hit' : '')}>
              <Link to={cardUrl(c)} className="hunt-pic"><CardFace card={c} /></Link>
              <h3 title={c.name}>{c.name}</h3>
              <span className="tiny muted set-line"><SetMark game={c.game} setId={c.setId} name={setName(c)} />{setName(c) ?? c.setId.toUpperCase()}{c.number && `, n° ${c.number}`}</span>
              <div className="prod-price">
                {p != null ? <b>{fmt(p)}</b> : <span className="tiny muted">{tr('Pas de prix connu')}</span>}
                {w.target != null
                  ? <span className={'tiny ' + (hit ? 'up' : 'muted')}>{hit ? tr('À ton prix (cible {v})', { v: fmt(w.target) }) : Number.isFinite(g) ? tr('Ta cible : {v}, encore {p} %', { v: fmt(w.target), p: Math.round(g) }) : tr('Ta cible : {v}', { v: fmt(w.target) })}</span>
                  : <Link to="/envies" className="tiny muted">{tr('Fixer ma cible')}</Link>}
              </div>
              <div className="prod-act">
                <VendorButtons title={c.name} sub={[setName(c) ?? c.setId.toUpperCase(), c.number && `n° ${c.number}`].filter(Boolean).join(', ')} pic={<CardFace card={c} />} price={p != null && tr('{v}, prix du marché', { v: fmt(p) })}
                  links={cardLinks(c, buyLang(c.game), c.number, isTcgOnly(c.game) ? c.id : undefined)} />
                <BoughtButton card={c} price={w.price} />
              </div>
            </article>
          )
        })}
      </div>
      <p className="muted tiny">{tr("Cardora ne voit pas le stock des vendeurs : chaque bouton ouvre la carte, ou sa recherche, sur le site. À toi de vérifier qu'elle y est en vente et à quel prix.")}</p>
    </section>
  )
}

export default function Shop() {
  const col = useCollection(), phone = usePhone()
  const favs = useFavGames()
  const [game, setGame] = useStartGame(g => !!gameMeta(g)?.tcg)
  // Mes jeux d'abord dans les puces (ceux qui ont une boutique), puis les grands jeux
  const chips = favFirst([...new Set([...favs.filter(g => gameMeta(g)?.tcg), ...MAIN])], g => g, favs).slice(0, Math.max(MAIN.length, favs.length))
  const [more, setMore] = useState(false)
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<KindId | 'all' | 'card'>('all')
  const [sealed, setSealed] = useState<Item[]>([])
  const [allSealed, setAllSealed] = useState(false)
  const [busySealed, setBusySealed] = useState(false)
  const asking = q.trim().length >= 2
  const [shelves, setShelves] = useState<Shelf[] | null>(null)
  const [err, setErr] = useState(false)
  const mine = new Set((col.sealed ?? []).map(x => x.id))
  const wishes = Object.values(col.wish ?? {})
  // Langue de la carte cherchée : le français pour les Français (si le jeu existe en français), sinon toutes
  const [lang, setLang] = useState<string | undefined>(() => frFirst(game))
  useEffect(() => { setLang(frFirst(game)) }, [game])
  const [found, setFound] = useState<Card[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [prices, setPrices] = useState<Record<string, Price | null>>({})

  const [focus, setFocus] = useState(false)
  const [filt, setFilt] = useState<Filters>({ sort: 'new' })
  const [maxTxt, setMaxTxt] = useState('')

  // Chercher une carte à acheter : les résultats arrivent lot par lot ; une nouvelle lettre annule la recherche d'avant
  useEffect(() => {
    const t = q.trim()
    if (t.length < 2 || !canFind(game)) { setFound(null); setBusy(false); return }
    const ac = new AbortController()
    setBusy(true)
    const id = window.setTimeout(() => {
      let first = true
      findCards(game, t, (cards, p) => {
        // Le premier lot remplace les résultats d'avant (valeur lue ici, pas dans la mise à jour, qui peut tourner plus tard)
        const fresh = first
        first = false
        if (fresh) { setPrices({}); setFilt(f => ({ sort: f.sort, max: f.max })) }
        setFound(x => (fresh ? cards : [...(x ?? []), ...cards.filter(c => !x?.some(y => y.key === c.key))]))
        // Pokémon, Magic, Yu-Gi-Oh!, Lorcana : le prix de chaque carte, une par une ; jeux TCGplayer : il arrive avec le lot
        if (canSearch(game)) for (const c of cards.slice(0, 40)) priceFor(c).then(v => { if (!ac.signal.aborted) setPrices(x => ({ ...x, [c.key]: v })) })
        else setPrices(x => ({ ...x, ...p }))
      }, ac.signal, lang === 'fr').catch(() => {}).finally(() => {
        if (ac.signal.aborted) return
        setBusy(false)
        if (first) setFound([])
      })
    }, 350)
    return () => { window.clearTimeout(id); ac.abort() }
  }, [q, game, lang])

  // Les noms des produits, en français si l'appli l'est
  const [names, setNames] = useState<{ game: GameId; n: Namer } | null>(null)
  useEffect(() => {
    let live = true
    namer(game, isFr()).then(n => { if (live) setNames({ game, n }) })
    if (game === 'pokemon') loadMons().catch(() => {}) // pour donner le nom anglais aux sites américains
    return () => { live = false }
  }, [game])
  const named = names?.game === game ? names.n : null

  // La même recherche dans les produits scellés (boosters, displays, coffrets, decks)
  useEffect(() => {
    const t = q.trim()
    setSealed([]); setAllSealed(false)
    if (t.length < 2 || !named) { setBusySealed(false); return }
    const ac = new AbortController()
    setBusySealed(true)
    const id = window.setTimeout(() => {
      findSealed(game, t, named, l => setSealed(x => [...x, ...l.filter(i => !x.some(y => y.x.id === i.x.id))]), ac.signal)
        .catch(() => {}).finally(() => { if (!ac.signal.aborted) setBusySealed(false) })
    }, 400)
    return () => { window.clearTimeout(id); ac.abort() }
  }, [q, game, named])
  const sealedShown = useMemo(() => {
    const l = sealed.filter(i => (kind === 'all' || i.kind === kind) && (filt.max == null || (i.x.price?.value != null && toEur(i.x.price)! <= filt.max)))
    const v = (i: Item) => i.x.price?.value ?? null
    if (filt.sort === 'new') return [...l].sort((a, b) => (b.set.date ?? '').localeCompare(a.set.date ?? '') || byShelf(a, b))
    const d = filt.sort === 'cheap' ? 1 : -1
    return [...l].sort((a, b) => Number(v(a) == null) - Number(v(b) == null) || ((v(a) ?? 0) - (v(b) ?? 0)) * d)
  }, [sealed, kind, filt.max, filt.sort])

  const sugg = useMemo(() => (found ? nameSuggestions(found, q).filter(n => n.toLowerCase() !== q.trim().toLowerCase()) : []), [found, q])
  // Rang des extensions par date de sortie, pour le tri « Plus récentes » (chargé une fois par jeu)
  const [ranks, setRanksOf] = useState<{ game: GameId; rank: Map<string, number> | null } | null>(null)
  useEffect(() => {
    if (!canSearch(game) || ranks?.game === game) return
    let live = true
    setRanks(game).then(rank => { if (live) setRanksOf({ game, rank }) }).catch(() => {})
    return () => { live = false }
  }, [game, ranks?.game])
  const rank = ranks?.game === game ? ranks.rank : null
  const shown = useMemo(() => (found ? applyFilters(found, prices, filt, rank) : []), [found, prices, filt, rank])
  const setOpts = useMemo(() => {
    const m = new Map<string, string>()
    for (const c of found ?? []) if (!m.has(c.setId)) m.set(c.setId, c.setName ? named?.set(c.setName) ?? c.setName : c.setId.toUpperCase())
    // Les extensions de la plus récente à la plus ancienne dans le filtre aussi
    const r = (code: string) => rank?.get(code) ?? Infinity
    return [...m].map(([code, label]) => ({ code, label })).sort((a, b) => (r(a.code) === r(b.code) ? 0 : r(a.code) < r(b.code) ? -1 : 1))
  }, [found, rank, named])
  const rarOpts = useMemo(() => [...new Set((found ?? []).map(c => c.rarity).filter((r): r is string => !!r))].sort().map(r => ({ code: r, label: rarityLabel(r) })), [found])
  const setMax = (v: string) => { setMaxTxt(v); const n = Number(v.replace(',', '.')); setFilt(f => ({ ...f, max: v.trim() && n > 0 ? n : undefined })) }
  const filtered = !!(filt.set || filt.rarity || filt.max != null)

  useEffect(() => {
    const cat = gameMeta(game)?.tcg
    if (!cat || !named) return
    let live = true
    setShelves(null); setErr(false)
    ;(async () => {
      const soon = new Date(Date.now() + 120 * 86400_000).toISOString().slice(0, 10)
      // Les dernières extensions et les précommandes (jusqu'à 4 mois). Rangées par ordre d'ajout chez TCGplayer :
      // leurs dates sont parfois changées pour de vieilles extensions.
      const sets = (await tcgSets(cat)).filter(s => (s.date ?? '') <= soon).sort((a, b) => Number(b.id) - Number(a.id)).slice(0, 7)
        // Ce qu'on peut acheter aujourd'hui d'abord, les précommandes ensuite
        .sort((a, b) => Number(!!a.soon) - Number(!!b.soon))
      const out: Shelf[] = []
      for (const s of sets) {
        const items = (await tcgSealed(cat, s.id).catch(() => [])).filter(x => x.image && !(isFr() && usOnly(x.name))).map(x => named.item(x, s)).sort(byShelf)
        if (items.length) out.push({ set: s, items })
        if (live) setShelves([...out])
      }
      if (live && !out.length) setShelves([])
    })().catch(() => live && setErr(true))
    return () => { live = false }
  }, [game, named])

  const asSealed = ({ x, set, name, setName }: Item): Sealed => ({
      id: `tcg-${x.id}`, game, kind: guessKind(x.name), name, setName, logo: set.logo,
      qty: 1, buy: null, value: x.price?.value != null ? Math.round(toEur(x.price)! * 100) / 100 : null,
      valueAt: x.price ? Date.now() : null, addedAt: Date.now(), image: x.image || undefined, src: x.src,
  })
  const addMine = (i: Item) => { saveSealed(asSealed(i)); toast(tr('Ajouté à ton scellé'), { img: i.x.image || undefined }) }

  const product = (i: Item) => {
    const { x, set, name } = i
    const have = mine.has(`tcg-${x.id}`)
    const price = x.price?.value != null ? fmt(toEur(x.price)!) : null
    const shop = { title: name, sub: i.setName, price: price && tr('{v}, prix du marché', { v: price }), pic: <img src={x.image} alt="" />, links: buyLinks(game, i.q, lang ?? frFirst(game), '', x.id, { sealed: true, en: x.name.replace(/\s*\[.*?\]\s*/g, ' ').trim() }) }
    const mineBtn = (cls = 'btn sm ghost') => <button className={cls} disabled={have} onClick={() => addMine(i)} title={tr("L'ajouter à ton scellé")}>{have ? tr('✓ Dans mon scellé') : tr('Je l’ai')}</button>
    return (
      <article key={x.id} className="prod">
        <SealedLook x={asSealed(i)} className="prod-pic" {...shop} action={mineBtn(have ? 'btn' : 'btn primary')}><img src={x.image.replace('_400w', '_in_1000x1000')} alt="" loading="lazy" onError={e => { if (e.currentTarget.src !== x.image) e.currentTarget.src = x.image }} /></SealedLook>
        <h3 title={name}>{name}</h3>
        <div className="prod-price">{price ? <><b>{price}</b><span className="tiny muted">{tr('prix du marché')}</span></> : <span className="tiny muted">{set.soon ? tr('Pas encore de prix') : tr('Pas de prix')}</span>}</div>
        <div className="prod-act">
          <VendorButtons {...shop} />
          {mineBtn()}
        </div>
      </article>
    )
  }
  // Pokémon en français : les vrais coffrets vendus en France, pas les photos américaines
  const frenchBoxes = game === 'pokemon' && (lang === 'fr' || (lang == null && isFr()))
  const noFrench = isFr() && lang === 'fr' && (game === 'magic' || game === 'lorcana') && !!found?.length && !found.some(c => c.en)

  return (
    <div className="stack fade-in shop" style={{ gap: 18, '--gc': gameColor(game) } as CSSProperties}>
      <div className="row between wrap" style={{ gap: 12 }}><h1>{phone ? tr('Acheter') : tr('Marché')}</h1>{!phone && <div className="mk-go"><Link to="/boutique/accessoires" className="btn">{tr('Sleeves et accessoires')}</Link><Link to={`/boutique/rayons?jeu=${game}`} className="btn">{tr('Voir toute la boutique')}</Link></div>}</div>

      <section className="cs-sum mk-hero">
      <div className="hunt">
        <div className="search hunt-q">
          <ISearch />
          <input className="field" placeholder={tr('Une carte, un booster, un coffret…')} value={q} onChange={e => setQ(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
            role="combobox" aria-expanded={focus && sugg.length > 0} aria-controls="hunt-sugg" aria-autocomplete="list" />
          {focus && sugg.length > 0 && (
            <ul className="sugg" id="hunt-sugg" role="listbox" aria-label={tr('Noms proposés')}>
              {sugg.map(n => <li key={n} role="option" aria-selected={false}><button type="button" onMouseDown={e => e.preventDefault()} onClick={() => { setQ(n); setFocus(false) }}><ISearch />{n}</button></li>)}
            </ul>
          )}
        </div>
        <LangPicker value={lang} onChange={setLang} any label="Langue de la carte cherchée" />
      </div>

      <div className="chips mk-games">
        {chips.map(id => (
          <button key={id} className={'chip' + (game === id ? ' on' : '')} style={{ '--gc': gameColor(id) } as CSSProperties} onClick={() => setGame(id)}><GameMark game={id} /></button>
        ))}
        {!chips.includes(game) && <button className="chip on" onClick={() => setMore(true)}><GameMark game={game} /></button>}
        <button className="chip-btn" aria-expanded={more} onClick={() => setMore(m => !m)}>{tr('Autres jeux')}</button>
      </div>
      {more && (
        <div className="logo-grid">
          {others().map(g => <button key={g.id} className={game === g.id ? 'on' : ''} aria-label={g.name} onClick={() => { setGame(g.id); setMore(false) }}><GameLogo game={g.id} name={g.name} /></button>)}
        </div>
      )}
      </section>
      {q.trim().length < 2 && wishes.length > 0 && <WishShelf wishes={wishes} budget={col.budget ?? null} />}
      {!asking && frenchBoxes && <FrBoxes short={phone} />}
      {!asking && !frenchBoxes && <h2 style={{ marginTop: 8 }}>{tr('Les dernières sorties')}</h2>}
      {!(frenchBoxes && !asking) && <div className="chips" role="group" aria-label={tr('Type de produit')}>
        {KINDS.filter(([k]) => asking || k !== 'card').map(([k, l]) => <button key={k} className="chip-btn" aria-pressed={kind === k || (!asking && kind === 'card' && k === 'all')} onClick={() => setKind(k)}>{tr(l)}</button>)}
      </div>}

      {q.trim().length >= 2 && (
        <section className="stack" style={{ gap: 10 }}>
          <div className="sec-h"><h2>{tr('Où trouver « {q} »', { q: q.trim() })}</h2>{kind === 'all' || kind === 'card' ? found && found.length > 0 && <span className="muted small">{filtered ? tr('{n} sur {t}', { n: shown.length, t: found.length }) : `${found.length} ${tr(found.length > 1 ? 'cartes' : 'carte')}`}</span> : null}</div>
          {!canFind(game) && (
            <div className="box stack">
              <p className="small">{tr("Pour ce jeu, je t'emmène directement chez les vendeurs :")}</p>
              <div className="row wrap" style={{ gap: 8 }}>{buyLinks(game, q.trim(), lang).map((l, i) => <a key={l.name} className={'btn sm' + (i ? '' : ' primary')} href={l.url} target="_blank" rel="noreferrer">{l.name}</a>)}</div>
            </div>
          )}
          {((found && found.length > 0) || sealed.length > 0) && (
            <div className="hunt-bar" role="group" aria-label={tr('Filtres')}>
              {setOpts.length > 1 && <LangMenu value={filt.set ?? ''} label={tr('Extension')} options={[{ code: '', label: tr('Toutes les extensions') }, ...setOpts]} onChange={v => setFilt(f => ({ ...f, set: v || undefined }))} />}
              {rarOpts.length > 1 && <LangMenu value={filt.rarity ?? ''} label={tr('Rareté')} options={[{ code: '', label: tr('Toutes les raretés') }, ...rarOpts]} onChange={v => setFilt(f => ({ ...f, rarity: v || undefined }))} />}
              <label className="hunt-max"><span>{tr('Prix max')}</span><input className="field" inputMode="decimal" placeholder="—" value={maxTxt} onChange={e => setMax(e.target.value)} aria-label={tr('Prix maximum en euros')} /><span>€</span></label>
              <div className="seg" role="group" aria-label={tr('Trier')}>
                {([['cheap', 'Moins chères'], ['dear', 'Plus chères'], ['new', 'Plus récentes']] as const).map(([k, l]) => <button key={k} className="chip-btn" aria-pressed={filt.sort === k} onClick={() => setFilt(f => ({ ...f, sort: k }))}>{tr(l)}</button>)}
              </div>
              {filtered && <button className="link small" onClick={() => { setFilt(f => ({ sort: f.sort })); setMaxTxt('') }}>{tr('Effacer les filtres')}</button>}
            </div>
          )}
          {kind !== 'card' && sealedShown.length > 0 && (
            <>
              <h3 className="shop-h">{tr('Boosters, displays et coffrets')}</h3>
              <div className="shop-grid">{sealedShown.slice(0, allSealed || kind !== 'all' ? 48 : 4).map(product)}</div>
              {kind === 'all' && !allSealed && sealedShown.length > 4 && <button className="btn sm" style={{ justifySelf: 'start', alignSelf: 'start' }} onClick={() => setAllSealed(true)}>{tr('Voir les {n} produits', { n: Math.min(48, sealedShown.length) })}</button>}
            </>
          )}
          {kind !== 'card' && busySealed && !sealedShown.length && kind !== 'all' && <div className="shop-grid">{Array.from({ length: 4 }, (_, i) => <div key={i} className="skel" style={{ height: 300 }} />)}</div>}
          {kind !== 'all' && kind !== 'card' && !busySealed && !sealedShown.length && <p className="muted small">{tr('Aucun produit de ce type trouvé. Essaie avec le nom de l’extension.')}</p>}
          {(kind === 'all' || kind === 'card') && <>
          {sealedShown.length > 0 && kind === 'all' && shown.length > 0 && <h3 className="shop-h">{tr('Cartes à l’unité')}</h3>}
          {noFrench && <p className="muted small">{tr('Pas de version française trouvée pour ce nom : voici les cartes en anglais.')}</p>}
          {busy && !found?.length && <div className="shop-grid">{Array.from({ length: 4 }, (_, i) => <div key={i} className="skel" style={{ height: 300 }} />)}</div>}
          {found && !busy && !busySealed && found.length === 0 && sealedShown.length === 0 && <p className="muted small">{tr("Rien trouvé. Vérifie l'orthographe ou essaie le nom en anglais.")}</p>}
          {found && found.length > 0 && shown.length === 0 && <p className="muted small">{tr('Aucune carte avec ces filtres.')}</p>}
          {shown.length > 0 && (
            <div className="shop-grid">
              {shown.map(c => {
                const p = prices[c.key]
                const name = isFr() ? variantFr(c.name) : c.name, ext = c.setName ? named?.set(c.setName) ?? c.setName : c.setId.toUpperCase(), no = numberIn(c, lang)
                return (
                  <article key={c.key} className="prod hunt-card">
                    <Link to={cardUrl(c)} className="hunt-pic"><CardFace card={c} /></Link>
                    <h3 title={name}>{name}</h3>
                    <span className="tiny muted set-line"><SetMark game={c.game} setId={c.setId} name={c.setName} />{ext}, n° {no}</span>
                    <div className="prod-price">{p === undefined ? <span className="tiny muted">{tr('Prix…')}</span> : toEur(p) != null ? <><b>{fmt(toEur(p))}</b><VerdictPill price={p} /></> : <span className="tiny muted">{tr('Pas de prix connu')}</span>}</div>
                    <div className="prod-act">
                      <VendorButtons title={name} sub={`${ext}, n° ${no}`} pic={<CardFace card={c} />} price={toEur(p) != null && tr('{v}, prix du marché', { v: fmt(toEur(p)) })}
                        links={cardLinks(c, lang, no, isTcgOnly(c.game) ? c.id : undefined)} />
                      <BoughtButton card={c} price={p} />
                    </div>
                  </article>
                )
              })}
            </div>
          )}
          {busy && !!found?.length && isTcgOnly(game) && <p className="muted small">{tr('Je cherche encore dans les autres extensions…')}</p>}
          {shown.length > 0 && <p className="muted tiny">{tr("Prix du marché, toutes langues. Cardora ne voit pas le stock des vendeurs : chaque bouton ouvre la carte, ou sa recherche, sur le site.")}</p>}
          </>}
        </section>
      )}

      {err && <p className="down small">{tr('Impossible de charger la boutique. Vérifie ta connexion et réessaie.')}</p>}
      {!asking && !frenchBoxes && !shelves && !err && <div className="shop-grid">{Array.from({ length: 8 }, (_, i) => <div key={i} className="skel" style={{ height: 260 }} />)}</div>}
      {!asking && shelves && shelves.length === 0 && <p className="muted small empty">{tr('Pas encore de produits avec photo pour ce jeu.')}</p>}

      {!asking && !frenchBoxes && shelves?.slice(0, phone ? 2 : undefined).map(({ set, items }) => {
        const list = items.filter(i => kind === 'all' || kind === 'card' || i.kind === kind)
        if (!list.length) return null
        const soon = set.soon
        return (
          <section key={set.id} className="stack" style={{ gap: 10 }}>
            <div className="sec-h">
              <h2>{items[0].setName}</h2>
              <span className={'badge' + (soon ? ' soon' : '')}>{tr(soon ? 'Sort le {d}' : 'Sorti le {d}', { d: when(set.date) })}</span>
            </div>
            <div className="shop-grid hunt-wish">
              {list.slice(0, 5).map(product)}
            </div>
            {list.length > 5 && <Link className="btn sm" style={{ alignSelf: 'start' }} to={`/boutique/rayons?jeu=${game}&ext=${set.id}`}>{tr('Voir les {n} produits', { n: list.length })}</Link>}
          </section>
        )
      })}
      {((!asking && !frenchBoxes && !!shelves?.length) || (asking && sealedShown.length > 0)) && (
        <p className="muted tiny">{isFr() && <>{tr('Les photos montrent l’édition anglaise : l’emballage français est le même dessin, avec les textes en français.')} </>}{tr("Prix TCGplayer (via TCGCSV) convertis en euros, mis à jour chaque jour. Sur Cardmarket le prix peut être différent. « Je l’ai » range le produit dans ton scellé, sur la page")} <Link to="/investir/scelle">{tr('Scellé')}</Link>.</p>
      )}
      {phone && !asking && (
        <nav className="ph-links" aria-label={tr('Acheter')}>
          {!frenchBoxes && <Link to={`/boutique/rayons?jeu=${game}`} className="ln"><IBox /><span>{tr('Toute la boutique')}</span><IChevron /></Link>}
          <Link to="/boutique/accessoires" className="ln"><ICards /><span>{tr('Sleeves et accessoires')}</span><IChevron /></Link>
          <Link to="/sorties" className="ln"><ICal /><span>{tr('Les prochaines sorties')}</span><IChevron /></Link>
          <Fold icon={<ITag />} title={tr('Repère les bonnes affaires')}><Deals wishes={wishes} /></Fold>
          <Fold icon={<IChart />} title={tr('Ce qui monte en ce moment')}>{game === 'pokemon' ? <><MarketIndex /><MarketTrends /><SetTrends /></> : <GameTop game={game} onPick={setQ} />}</Fold>
        </nav>
      )}
      {!phone && <>
      {!asking && <AccessoriesBand game={game} />}
      {!asking && <Deals wishes={wishes} />}
      {q.trim().length < 2 && game === 'pokemon' && <><MarketIndex /><MarketTrends /><SetTrends /></>}
      {q.trim().length < 2 && game !== 'pokemon' && <GameTop game={game} onPick={setQ} />}
      {q.trim().length < 2 && <Upcoming />}
      <ShareTiles />
      </>}
    </div>
  )
}
