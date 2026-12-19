import { t as tr } from '../lib/i18n'
import { useEffect, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { TradeCheck } from '../components/InvestTools'
import { PICK_GAMES, gameColor, gameMeta } from '../lib/games'
import { tcgSealed, tcgSets, type TcgSealed } from '../lib/tcg'
import { canSearch, isTcgOnly, priceFor, searchCards } from '../lib/games'
import { LangPicker, buyLinks } from '../components/Lang'
import { CardFace } from '../components/CardFace'
import { GameTop, MarketIndex, MarketTrends, SetTrends } from '../components/Market'
import { ISearch } from '../components/Icons'
import { Upcoming } from '../components/Upcoming'
import { useSetName } from '../lib/setNames'
import { favFirst, useStartGame } from '../lib/favGames'
import { useFavGames } from '../lib/sync'
import { toEur } from '../lib/store'
import type { Card, Price } from '../lib/types'
import { fmt, getState, guessKind, saveSealed, setWishPrice, USD_TO_EUR, useCollection, type Wish } from '../lib/store'
import type { GameId, SetInfo } from '../lib/types'
import { toast } from '../lib/toast'
import { SetMark } from '../components/Marks'
import { GameLogo, GameMark } from '../components/Logos'

const MAIN: GameId[] = ['pokemon', 'onepiece', 'lorcana', 'magic', 'yugioh', 'riftbound']
const OTHERS = PICK_GAMES.filter(g => g.tcg && !MAIN.includes(g.id))
const KINDS: [RegExp, string][] = [[/./, 'Tout'], [/pack|booster(?! box)/i, 'Boosters'], [/booster box|display/i, 'Displays'], [/elite trainer|collection|premium|gift|bundle|coffret/i, 'Coffrets'], [/deck|starter/i, 'Decks']]

const cmSearch = (game: GameId, q: string) => {
  const cm = gameMeta(game)?.cm
  return cm ? `https://www.cardmarket.com/fr/${cm}/Products/Search?searchString=${encodeURIComponent(q)}` : null
}
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
const when = (d?: string) => (d ? `${Number(d.slice(8, 10))} ${MOIS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : '')

type Shelf = { set: SetInfo; items: TcgSealed[] }

/** Écart entre le prix du moment et la cible, en % (négatif ou nul = à ton prix). */
const gap = (w: Wish) => { const p = toEur(w.price); return w.target != null && p != null ? ((p - w.target) / w.target) * 100 : Infinity }
const cardUrl = (c: Card) => `/carte/${c.game}/${encodeURIComponent(c.setId)}/${encodeURIComponent(c.id)}`

/** Mes envies en haut du Marché : prix du moment, ma cible, et les vendeurs où la chercher. */
function WishShelf({ wishes }: { wishes: Wish[] }) {
  // Le prix du moment de chaque envie (enregistré, comme sur la page Envies)
  useEffect(() => { for (const w of Object.values(getState().wish ?? {})) priceFor(w.card).then(p => { if (p) setWishPrice(w.card.key, p) }).catch(() => {}) }, [])
  // D'abord celles à ton prix, puis les plus proches de ta cible, puis les plus récentes
  const list = [...wishes].sort((a, b) => (gap(a) <= 0 ? 0 : 1) - (gap(b) <= 0 ? 0 : 1) || gap(a) - gap(b) || b.addedAt - a.addedAt)
  const hits = list.filter(w => gap(w) <= 0).length
  const setName = useSetName(list.map(w => w.card))
  return (
    <section className="stack" style={{ gap: 10 }}>
      <div className="sec-h">
        <div className="row" style={{ gap: 10, alignItems: 'baseline' }}><h2>{tr('Mes envies')}</h2>
        <span className={'small ' + (hits ? 'up' : 'muted')}>{hits ? tr('{n} à ton prix', { n: hits }) : `${list.length} ${tr(list.length > 1 ? 'cartes' : 'carte')}`}</span></div>
        <Link to="/envies" className="link">{tr('Toutes mes envies')}</Link>
      </div>
      <div className="shop-grid">
        {list.slice(0, 8).map(w => {
          const c = w.card, p = toEur(w.price), g = gap(w), hit = g <= 0
          return (
            <article key={c.key} className={'prod hunt-card' + (hit ? ' hit' : '')}>
              <Link to={cardUrl(c)} className="hunt-pic"><CardFace card={c} /></Link>
              <h3 title={c.name}>{c.name}</h3>
              <span className="tiny muted set-line"><SetMark game={c.game} setId={c.setId} name={setName(c)} />{setName(c) ?? c.setId.toUpperCase()}, n° {c.number}</span>
              <div className="prod-price">
                {p != null ? <b>{fmt(p)}</b> : <span className="tiny muted">{tr('Pas de prix connu')}</span>}
                {w.target != null
                  ? <span className={'tiny ' + (hit ? 'up' : 'muted')}>{hit ? tr('À ton prix (cible {v})', { v: fmt(w.target) }) : Number.isFinite(g) ? tr('Ta cible : {v}, encore {p} %', { v: fmt(w.target), p: Math.round(g) }) : tr('Ta cible : {v}', { v: fmt(w.target) })}</span>
                  : <Link to="/envies" className="tiny muted">{tr('Fixer ma cible')}</Link>}
              </div>
              <div className="prod-act">{buyLinks(c.game, c.name, undefined, c.number, isTcgOnly(c.game) ? c.id : undefined).map((l, i) => <a key={l.name} className={'btn sm' + (i ? '' : ' primary')} href={l.url} target="_blank" rel="noreferrer">{l.name}</a>)}</div>
            </article>
          )
        })}
      </div>
      <p className="muted tiny">{tr("Cardora ne voit pas le stock des vendeurs : chaque bouton ouvre la carte, ou sa recherche, sur le site. À toi de vérifier qu'elle y est en vente et à quel prix.")}</p>
    </section>
  )
}

export default function Shop() {
  const col = useCollection()
  const favs = useFavGames()
  const [game, setGame] = useStartGame(g => !!gameMeta(g)?.tcg)
  // Mes jeux d'abord dans les puces (ceux qui ont une boutique), puis les grands jeux
  const chips = favFirst([...new Set([...favs.filter(g => gameMeta(g)?.tcg), ...MAIN])], g => g, favs).slice(0, Math.max(MAIN.length, favs.length))
  const [more, setMore] = useState(false)
  const [kind, setKind] = useState(0)
  const [shelves, setShelves] = useState<Shelf[] | null>(null)
  const [err, setErr] = useState(false)
  const mine = new Set((col.sealed ?? []).map(x => x.id))
  const wishes = Object.values(col.wish ?? {})
  const [q, setQ] = useState('')
  const [lang, setLang] = useState<string | undefined>()
  const [found, setFound] = useState<Card[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [prices, setPrices] = useState<Record<string, Price | null>>({})

  // Chercher une carte à acheter
  useEffect(() => {
    const t = q.trim()
    if (t.length < 2 || !canSearch(game)) { setFound(null); return }
    setBusy(true)
    const id = window.setTimeout(() => {
      searchCards(game, t).then(list => {
        setFound(list)
        // Le prix des 12 premières, une par une
        for (const c of list.slice(0, 12)) priceFor(c).then(p => setPrices(x => ({ ...x, [c.key]: p })))
      }).catch(() => setFound([])).finally(() => setBusy(false))
    }, 400)
    return () => window.clearTimeout(id)
  }, [q, game])

  useEffect(() => {
    const cat = gameMeta(game)?.tcg
    if (!cat) return
    let live = true
    setShelves(null); setErr(false)
    ;(async () => {
      const soon = new Date(Date.now() + 120 * 86400_000).toISOString().slice(0, 10)
      // Les dernières extensions et les précommandes (jusqu'à 4 mois). Rangées par ordre d'ajout chez TCGplayer :
      // leurs dates sont parfois changées pour de vieilles extensions.
      const sets = (await tcgSets(cat)).filter(s => (s.date ?? '') <= soon).sort((a, b) => Number(b.id) - Number(a.id)).slice(0, 6)
      const out: Shelf[] = []
      for (const s of sets) {
        const items = await tcgSealed(cat, s.id).catch(() => [] as TcgSealed[])
        if (items.some(x => x.image)) out.push({ set: s, items: items.filter(x => x.image) })
        if (live) setShelves([...out])
      }
      if (live && !out.length) setShelves([])
    })().catch(() => live && setErr(true))
    return () => { live = false }
  }, [game])

  const addMine = (x: TcgSealed, set: SetInfo) => {
    saveSealed({
      id: `tcg-${x.id}`, game, kind: guessKind(x.name), name: x.name, setName: set.name, logo: set.logo,
      qty: 1, buy: null, value: x.price?.value != null ? Math.round(x.price.value * USD_TO_EUR * 100) / 100 : null,
      valueAt: x.price ? Date.now() : null, addedAt: Date.now(), image: x.image || undefined, src: x.src,
    })
    toast(tr('Ajouté à ton scellé'), { img: x.image || undefined })
  }

  return (
    <div className="stack fade-in shop" style={{ gap: 18, '--gc': gameColor(game) } as CSSProperties}>
      <div className="stack" style={{ gap: 6 }}>
        <h1>{tr('Marché')}</h1>
        <p className="muted small" style={{ maxWidth: 620 }}>
          {tr('Ce qui monte, ce qui baisse, et où acheter.')}
        </p>
      </div>

      {q.trim().length < 2 && wishes.length > 0 && <WishShelf wishes={wishes} />}

      <div className="hunt">
        <div className="search"><ISearch /><input className="field" placeholder={tr('Quelle carte tu cherches ?')} value={q} onChange={e => setQ(e.target.value)} /></div>
        <LangPicker value={lang} onChange={setLang} any label="Langue de la carte cherchée" />
      </div>

      <div className="chips">
        {chips.map(id => (
          <button key={id} className={'chip' + (game === id ? ' on' : '')} style={{ '--gc': gameColor(id) } as CSSProperties} onClick={() => setGame(id)}><GameMark game={id} /></button>
        ))}
        {!chips.includes(game) && <button className="chip on" onClick={() => setMore(true)}><GameMark game={game} /></button>}
        <button className="chip-btn" aria-expanded={more} onClick={() => setMore(m => !m)}>{tr('Autres jeux')}</button>
      </div>
      {more && (
        <div className="logo-grid">
          {OTHERS.map(g => <button key={g.id} className={game === g.id ? 'on' : ''} aria-label={g.name} onClick={() => { setGame(g.id); setMore(false) }}><GameLogo game={g.id} name={g.name} /></button>)}
        </div>
      )}
      {q.trim().length < 2 && game === 'pokemon' && <><MarketIndex /><MarketTrends /><SetTrends /></>}
      {q.trim().length < 2 && game !== 'pokemon' && <GameTop game={game} />}
      {q.trim().length < 2 && <Upcoming />}
      {q.trim().length < 2 && <h2 style={{ marginTop: 8 }}>{tr('Les dernières sorties')}</h2>}
      {q.trim().length < 2 && <div className="chips" role="group" aria-label={tr('Type de produit')}>
        {KINDS.map(([, l], i) => <button key={l} className="chip-btn" aria-pressed={kind === i} onClick={() => setKind(i)}>{tr(l)}</button>)}
      </div>}

      {q.trim().length >= 2 && (
        <section className="stack" style={{ gap: 10 }}>
          <div className="sec-h"><h2>{tr('Où trouver « {q} »', { q: q.trim() })}</h2>{found && <span className="muted small">{found.length} {tr(found.length > 1 ? 'cartes' : 'carte')}</span>}</div>
          {!canSearch(game) && (
            <div className="box stack">
              <p className="small">{tr("Pour ce jeu, je t'emmène directement chez les vendeurs :")}</p>
              <div className="row wrap" style={{ gap: 8 }}>{buyLinks(game, q.trim(), lang).map((l, i) => <a key={l.name} className={'btn sm' + (i ? '' : ' primary')} href={l.url} target="_blank" rel="noreferrer">{l.name}</a>)}</div>
            </div>
          )}
          {busy && <div className="shop-grid">{Array.from({ length: 4 }, (_, i) => <div key={i} className="skel" style={{ height: 300 }} />)}</div>}
          {found && !busy && found.length === 0 && <p className="muted small">{tr("Aucune carte trouvée. Vérifie l'orthographe ou essaie le nom en anglais.")}</p>}
          {found && !busy && found.length > 0 && (
            <div className="shop-grid">
              {found.slice(0, 24).map(c => {
                const p = prices[c.key]
                                return (
                  <article key={c.key} className="prod hunt-card">
                    <Link to={`/carte/${c.game}/${encodeURIComponent(c.setId)}/${encodeURIComponent(c.id)}`} className="hunt-pic"><CardFace card={c} /></Link>
                    <h3 title={c.name}>{c.name}</h3>
                    <span className="tiny muted set-line"><SetMark game={c.game} setId={c.setId} name={c.setName} />{c.setName ?? c.setId.toUpperCase()}, n° {c.number}</span>
                    <div className="prod-price">{p === undefined ? <span className="tiny muted">{tr('Prix…')}</span> : p ? <><b>{fmt(toEur(p) ?? 0)}</b><span className="tiny muted">{tr('prix du marché, toutes langues')}</span></> : <span className="tiny muted">{tr('Pas de prix connu')}</span>}</div>
                    <div className="prod-act">{buyLinks(c.game, c.name, lang, c.number, isTcgOnly(c.game) ? c.id : undefined).map((l, i) => <a key={l.name} className={'btn sm' + (i ? '' : ' primary')} href={l.url} target="_blank" rel="noreferrer">{l.name}</a>)}</div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      )}

      {err && <p className="down small">{tr('Impossible de charger la boutique. Vérifie ta connexion et réessaie.')}</p>}
      {!shelves && !err && <div className="shop-grid">{Array.from({ length: 8 }, (_, i) => <div key={i} className="skel" style={{ height: 260 }} />)}</div>}
      {shelves && shelves.length === 0 && <p className="muted small empty">{tr('Pas encore de produits avec photo pour ce jeu.')}</p>}

      {shelves?.map(({ set, items }) => {
        const list = items.filter(x => KINDS[kind][0].test(x.name))
        if (!list.length) return null
        const soon = set.soon
        return (
          <section key={set.id} className="stack" style={{ gap: 10 }}>
            <div className="sec-h">
              <h2>{set.name}</h2>
              <span className={'badge' + (soon ? ' soon' : '')}>{soon ? `Sortie le ${when(set.date)}` : `Sorti le ${when(set.date)}`}</span>
            </div>
            <div className="shop-grid">
              {list.slice(0, 12).map(x => {
                const cm = cmSearch(game, x.name.replace(/\s*\[.*?\]\s*/g, ' '))
                const have = mine.has(`tcg-${x.id}`)
                return (
                  <article key={x.id} className="prod">
                    <div className="prod-pic"><img src={x.image.replace('_400w', '_in_1000x1000')} alt="" loading="lazy" onError={e => { e.currentTarget.src = x.image }} /></div>
                    <h3 title={x.name}>{x.name}</h3>
                    <div className="prod-price">
                      {x.price?.value != null ? <><b>{fmt(x.price.value * USD_TO_EUR)}</b><span className="tiny muted">{tr('prix du marché ({v})', { v: fmt(x.price.value, 'USD') })}</span></> : <span className="tiny muted">{soon ? tr('Pas encore de prix') : tr('Pas de prix')}</span>}
                    </div>
                    <div className="prod-act">
                      {cm && <a className="btn sm primary" href={cm} target="_blank" rel="noreferrer">Cardmarket</a>}
                      <a className={'btn sm' + (cm ? '' : ' primary')} href={`https://www.tcgplayer.com/product/${x.id}`} target="_blank" rel="noreferrer">TCGplayer</a>
                      <button className="btn sm ghost" disabled={have} onClick={() => addMine(x, set)} title={tr("L'ajouter à ton scellé")}>{have ? tr('✓ Dans mon scellé') : tr("Je l'ai")}</button>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        )
      })}
      {shelves && shelves.length > 0 && (
        <p className="muted tiny">{tr("Prix TCGplayer (via TCGCSV) convertis en euros, mis à jour chaque jour. Sur Cardmarket le prix peut être différent. « Je l'ai » range le produit dans ton scellé, sur la page")} <Link to="/investir/scelle">{tr('Scellé')}</Link>.</p>
      )}
      <TradeCheck />
    </div>
  )
}
