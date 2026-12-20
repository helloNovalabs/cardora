import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getAppLang, t as tr } from '../lib/i18n'
import { gameTop, marketCached, marketCards, setIndex, type MarketCard, type SetCost, type TopCard } from '../lib/market'
import { cardsToFr, frSets, isFr, rarityLabel, setToFr, variantFr } from '../lib/frNames'
import { fmt, money, USD_TO_EUR } from '../lib/store'
import type { GameId } from '../lib/types'
import { CardFace } from './CardFace'
import { SetMark } from './Marks'

export const url = (c: MarketCard['card']) => `/carte/${c.game}/${encodeURIComponent(c.setId)}/${encodeURIComponent(c.id)}`
export const pctText = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(Math.abs(n) < 10 ? 1 : 0).replace('.', ',')} %`

export function useMarket() {
  const [list, setList] = useState<MarketCard[] | null>(marketCached)
  useEffect(() => {
    let live = true
    marketCards(l => { if (live) setList(l) }).then(l => { if (live) setList(l) }).catch(() => { if (live) setList(x => x ?? []) })
    return () => { live = false }
  }, [])
  return list
}

/** La vraie évolution : moyenne 30 jours, 7 jours, hier, aujourd'hui. */
function Spark({ m }: { m: MarketCard }) {
  const p = [m.price.avg30, m.price.avg7, m.price.avg1, m.price.value].filter((v): v is number => v != null)
  if (p.length < 2) return null
  const lo = Math.min(...p), hi = Math.max(...p), span = hi - lo || 1
  const pts = p.map((v, i) => `${(i / (p.length - 1)) * 100},${26 - ((v - lo) / span) * 22}`).join(' ')
  return <svg className={'mk-spark ' + ((m.trend ?? 0) >= 0 ? 'up' : 'down')} viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden><polyline points={pts} vectorEffect="non-scaling-stroke" /></svg>
}

function Item({ m, rank }: { m: MarketCard; rank: number }) {
  return (
    <Link to={url(m.card)} className={'mk-item' + (rank === 1 ? ' first' : '')}>
      <span className="mk-pic"><CardFace card={rank === 1 ? { ...m.card, image: m.card.image.replace('/low.webp', '/high.webp') } : m.card} /></span>
      <span className="mk-rank">{rank}</span>
      <span className="mk-info">
        <b className="ellipsis">{m.card.name}</b>
        <small className="ellipsis set-line"><SetMark game={m.card.game} setId={m.card.setId} name={m.card.setName} />{m.card.setName}</small>
        <Spark m={m} />
        <span className="mk-num"><strong>{fmt(m.price.value)}</strong>{m.trend != null && <em className={m.trend >= 0 ? 'up' : 'down'}>{pctText(m.trend)}</em>}</span>
      </span>
    </Link>
  )
}

const BUDGETS: [string, number, number][] = [['Tous les prix', 0, Infinity], ['Moins de 50 €', 0, 50], ['50 à 200 €', 50, 200], ['Plus de 200 €', 200, Infinity]]
const VIEWS = ['Ça monte', 'Ça baisse', 'Les plus chères']

/** Le classement du marché Pokémon. */
export function MarketTrends() {
  const list = useMarket()
  const [view, setView] = useState(0)
  const [budget, setBudget] = useState(0)
  const shown = useMemo(() => {
    const [, lo, hi] = BUDGETS[budget]
    const l = (list ?? []).filter(m => m.price.value! >= lo && m.price.value! < hi)
    if (view === 0) return l.filter(m => (m.trend ?? 0) > 0).sort((a, b) => b.trend! - a.trend!)
    if (view === 1) return l.filter(m => (m.trend ?? 0) < 0).sort((a, b) => a.trend! - b.trend!)
    return [...l].sort((a, b) => b.price.value! - a.price.value!)
  }, [list, view, budget])
  return (
    <section className="stack mk" style={{ gap: 14 }}>
      <div className="mk-tabs" role="tablist">
        {VIEWS.map((v, i) => <button key={v} role="tab" aria-selected={view === i} onClick={() => setView(i)}>{tr(v)}</button>)}
      </div>
      <div className="chips" role="group" aria-label={tr('Budget')}>
        {BUDGETS.map(([l], i) => <button key={l} className="chip-btn" aria-pressed={budget === i} onClick={() => setBudget(i)}>{tr(l)}</button>)}
      </div>
      {!list || (list.length === 0) ? <div className="mk-grid">{Array.from({ length: 5 }, (_, i) => <div key={i} className={'skel' + (i ? '' : ' mk-skel')} style={{ minHeight: 150 }} />)}</div>
        : shown.length === 0 ? <p className="muted small">{tr('Aucune carte à ce prix pour le moment.')}</p>
        : <div className="mk-grid">{shown.slice(0, 7).map((m, i) => <Item key={m.card.key} m={m} rank={i + 1} />)}</div>}
      <p className="muted tiny">{tr('Prix Cardmarket du jour. Le pourcentage compare la moyenne sur 7 jours à celle sur 30 jours, pour les cartes rares des dernières extensions. Ce n’est pas un conseil d’achat.')}</p>
    </section>
  )
}

/** Sur l'accueil : les cartes qui montent le plus. */
export function MarketRail() {
  const list = useMarket()
  const top = (list ?? []).filter(m => (m.trend ?? 0) > 0).sort((a, b) => b.trend! - a.trend!).slice(0, 10)
  if (!top.length) return null
  return (
    <section className="stack" style={{ gap: 6 }}>
      <div className="sec-h"><h2>{tr('Ça monte en ce moment')}</h2><Link to="/boutique">{tr('Voir le marché')}</Link></div>
      <div className="rail">
        {top.map(m => (
          <Link key={m.card.key} to={url(m.card)} className="mini">
            <div className="pic"><CardFace card={m.card} /></div>
            <span className="nm ellipsis">{m.card.name}</span>
            <span className="delta up">{pctText(m.trend!)}</span>
          </Link>
        ))}
      </div>
    </section>
  )
}

/** Pokémon : les extensions qui montent (moyenne de leurs cartes rares). */
export function SetTrends() {
  const list = useMarket()
  const sets = useMemo(() => setIndex(list ?? []), [list])
  if (sets.length < 2) return null
  const max = Math.max(...sets.map(x => Math.abs(x.trend)), 1)
  return (
    <section className="stack" style={{ gap: 10 }}>
      <div className="sec-h"><h2>{tr('Les extensions qui bougent')}</h2></div>
      <div className="mk-sets">
        {sets.map(x => (
          <Link key={x.setId} to={`/jeux/pokemon/${encodeURIComponent(x.setId)}`} className="mk-set">
            <span className="mk-set-pics">{x.pics.map(c => <span key={c.key}><CardFace card={c} /></span>)}</span>
            <span className="mk-set-txt">
              <b className="ellipsis">{x.setName}</b>
              <small>{tr('{n} cartes rares suivies', { n: x.n })}</small>
              <span className="mk-bar"><span className={x.trend >= 0 ? 'up' : 'down'} style={{ width: Math.max(4, (Math.abs(x.trend) / max) * 100) + '%' }} /></span>
            </span>
            <em className={x.trend >= 0 ? 'up' : 'down'}>{pctText(x.trend)}</em>
          </Link>
        ))}
      </div>
      <p className="muted tiny">{tr('Moyenne des cartes rares de chaque extension : prix des 7 derniers jours comparé aux 30 derniers jours.')}</p>
    </section>
  )
}

/** Les autres jeux : les cartes les plus chères des dernières sorties, et ce que coûte chaque extension complète. */
export function GameTop({ game, onPick }: { game: GameId; onPick?: (name: string) => void }) {
  const [d, setD] = useState<{ cards: TopCard[]; sets: SetCost[] } | null>(null)
  const [err, setErr] = useState(false)
  useEffect(() => {
    let live = true
    setD(null); setErr(false)
    gameTop(game).then(async x => {
      if (!live) return
      setD(x)
      if (!isFr() || !x.cards.length) return
      // Noms (et images, quand elles existent) en français
      const [cards, sets] = await Promise.all([cardsToFr(x.cards.map(c => c.card)).catch(() => x.cards.map(c => c.card)), frSets(game).catch(() => new Map<string, string>())])
      if (live) setD({ cards: x.cards.map((c, i) => ({ ...c, card: { ...cards[i], name: variantFr(cards[i].name) }, setName: setToFr(c.setName, sets) })), sets: x.sets.map(y => ({ ...y, set: { ...y.set, name: setToFr(y.set.name, sets) } })) })
    }).catch(() => live && setErr(true))
    return () => { live = false }
  }, [game])
  if (err) return null
  const own = !['magic', 'yugioh', 'lorcana'].includes(game) // ces trois-là ont leurs propres fiches (autres identifiants)
  const eur = (usd: number) => fmt(usd * USD_TO_EUR)
  return (
    <section className="stack mk" style={{ gap: 14 }}>
      <div className="sec-h"><h2>{tr('Les cartes les plus chères des dernières sorties')}</h2></div>
      {!d ? <div className="mk-grid">{Array.from({ length: 5 }, (_, i) => <div key={i} className={'skel' + (i ? '' : ' mk-skel')} style={{ minHeight: 150 }} />)}</div>
        : d.cards.length === 0 ? <p className="muted small">{tr('Pas encore de prix pour ce jeu.')}</p>
        : <div className="mk-grid">{d.cards.slice(0, 7).map((x, i) => {
          const body = <>
            <span className="mk-pic"><CardFace card={i === 0 ? { ...x.card, image: x.card.image.replace('_400w', '_in_1000x1000') } : x.card} /></span>
            <span className="mk-rank">{i + 1}</span>
            <span className="mk-info">
              <b className="ellipsis">{x.card.name}</b>
              <small className="ellipsis set-line"><SetMark game={x.card.game} setId={x.card.setId} name={x.setName} />{x.setName}{x.card.rarity ? `, ${rarityLabel(x.card.rarity)}` : ''}</small>
              <span className="mk-num"><strong>{eur(x.usd)}</strong>{getAppLang() === 'en' && <small>{money(x.usd, 'USD')}</small>}</span>
            </span>
          </>
          return own
            ? <Link key={x.card.key} to={url(x.card)} className={'mk-item' + (i === 0 ? ' first' : '')}>{body}</Link>
            : onPick ? <button key={x.card.key} type="button" onClick={() => { onPick(x.card.name.replace(/(\s*[([][^)\]]*[)\]])+\s*$/, '').replace(/ [–-] .*/, '')); window.scrollTo({ top: 0, behavior: 'smooth' }) }} className={'mk-item' + (i === 0 ? ' first' : '')}>{body}</button>
            : <a key={x.card.key} href={`https://www.tcgplayer.com/product/${x.card.id}`} target="_blank" rel="noreferrer" className={'mk-item' + (i === 0 ? ' first' : '')}>{body}</a>
        })}</div>}
      {d && d.sets.length > 0 && (
        <>
          <h3 className="small" style={{ marginTop: 6 }}>{tr('Combien coûte une extension complète')}</h3>
          <div className="mk-cost">
            {d.sets.map(x => (
              <Link key={x.set.id} to={`/jeux/${game}/${encodeURIComponent(x.set.id)}`} className="mk-cost-row">
                <span className="ellipsis"><b>{x.set.name}</b><small>{tr('{n} cartes', { n: x.n })}{x.best ? `, ${tr('la plus chère')} ${eur(x.best.usd)}` : ''}</small></span>
                <strong>{eur(x.full)}</strong>
              </Link>
            ))}
          </div>
        </>
      )}
      <p className="muted tiny">{tr('Prix du marché TCGplayer (via TCGCSV) convertis en euros, une carte de chaque. Sur Cardmarket le prix peut être différent. Ce n’est pas un conseil d’achat.')}</p>
    </section>
  )
}

/** L'indice du marché Pokémon : la moyenne des cartes rares des dernières extensions. */
export function useMarketIndex() {
  const list = useMarket()
  return useMemo(() => {
    const l = (list ?? []).filter(m => m.trend != null)
    if (l.length < 8) return null
    const d30 = l.filter(m => m.price.avg30 && m.price.value != null)
    return {
      avg7: l.reduce((n, m) => n + m.trend!, 0) / l.length,
      avg30: d30.length ? d30.reduce((n, m) => n + ((m.price.value! - m.price.avg30!) / m.price.avg30!) * 100, 0) / d30.length : 0,
      up: l.filter(m => m.trend! > 0).length, down: l.filter(m => m.trend! < 0).length, n: l.length,
      best: [...l].sort((a, b) => b.trend! - a.trend!)[0],
      worth: l.reduce((n, m) => n + (m.price.value ?? 0), 0),
    }
  }, [list])
}

/** En tête du Marché : l'indice, combien montent, combien baissent, et la carte qui monte le plus. */
export function MarketIndex() {
  const idx = useMarketIndex()
  if (!idx) return <div className="skel" style={{ height: 150, borderRadius: 16 }} />
  const up = idx.avg7 >= 0
  const share = (idx.up / idx.n) * 100
  return (
    <section className={'mk-index ' + (up ? 'up' : 'down')}>
      <div className="mk-idx-main">
        <span className="kicker">{tr('Indice du marché Pokémon')}</span>
        <strong className="num">{pctText(idx.avg7)}</strong>
        <small className="muted">{tr('Les {n} cartes rares les plus récentes, cette semaine comparée au mois', { n: idx.n })}</small>
      </div>
      <div className="mk-idx-side">
        <div className="mk-breadth" aria-label={tr('{u} montent, {d} baissent', { u: idx.up, d: idx.down })}>
          <span className="up" style={{ width: share + '%' }} /><span className="down" style={{ width: 100 - share + '%' }} />
        </div>
        <p className="small"><b className="up">{idx.up}</b> {tr('montent')}, <b className="down">{idx.down}</b> {tr('baissent')}</p>
        {idx.best && (
          <Link to={url(idx.best.card)} className="mk-idx-best">
            <span className="mk-set-pics"><span><CardFace card={idx.best.card} /></span></span>
            <span className="ellipsis small">{tr('Plus forte hausse')} : <b>{idx.best.card.name}</b></span>
            <em className="up">{pctText(idx.best.trend!)}</em>
          </Link>
        )}
      </div>
    </section>
  )
}

/** Le bandeau qui défile : les cartes qui ont le plus bougé cette semaine, avec leur prix. */
export function MarketTicker() {
  const list = useMarket()
  const items = (list ?? []).filter(m => m.trend != null && Math.abs(m.trend) >= 1 && m.card.image)
    .sort((a, b) => Math.abs(b.trend!) - Math.abs(a.trend!)).slice(0, 18)
  if (items.length < 4) return <div className="ticker wait" aria-hidden />
  const row = [...items, ...items]
  return (
    <div className="ticker">
      <span className="ticker-tag">{tr('Cette semaine')}</span>
      <div className="ticker-track">
        <div className="ticker-in" style={{ animationDuration: items.length * 4 + 's' }}>
          {row.map((m, i) => (
            <Link key={i} to={url(m.card)} className="tk" tabIndex={i < items.length ? 0 : -1} aria-hidden={i >= items.length || undefined}>
              <img src={m.card.image} alt="" loading="lazy" />
              <b>{m.card.name}</b>
              <span>{fmt(m.price.value)}</span>
              <em className={m.trend! >= 0 ? 'up' : 'down'}>{pctText(m.trend!)}</em>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
