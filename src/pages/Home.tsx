import { NewYearBand } from '../components/NewYearBand'
import { PlansStrip } from '../components/PlansStrip'
import { hasUnseenNews, SEEN, UPDATES } from '../lib/news'
import { useState } from 'react'
import { getAppLang, t as tr } from '../lib/i18n'
import { Link } from 'react-router-dom'
import { fmt, totals, unitValue, useCollection } from '../lib/store'
import { TotalSplit } from '../components/TotalSplit'
import { usePhone } from '../lib/usePhone'
import { BinderTiles } from '../components/Binders'
import { CardFace } from '../components/CardFace'
import { MarketTop, pctText, url as mUrl, useMarket } from '../components/Market'
import { GAMES, pickGames } from '../lib/games'
import { IPlus } from '../components/Icons'
import { CountUp } from '../components/CountUp'
import { WishAlert } from '../components/InvestTools'
import { RiseAlert } from '../components/RiseAlert'
import { Deck, type DeckCard } from '../components/Deck'
import { GameMark, TrustStrip } from '../components/Logos'
import { GameFace } from '../components/GameFace'
import { LogoRow } from '../components/Logos'
import { Upcoming } from '../components/Upcoming'
import { ValueChart } from '../components/Visuals'
import { TradeRow } from '../components/Trade'
import { positions, type Position } from '../lib/portfolio'
import { Later } from '../components/Later'
import { Fan } from '../components/Fan'
import { KeepCards } from '../components/KeepCards'

const cardUrl = (c: { game: string; setId: string; id: string }) => `/carte/${c.game}/${encodeURIComponent(c.setId)}/${encodeURIComponent(c.id)}`

/** Ce que la variation sur 30 jours a ajouté ou retiré, en euros. */
const effect = (p: Position) => (p.ch30 == null || p.ch30 <= -100 ? 0 : p.value - p.value / (1 + p.ch30 / 100))
const sumUp = (l: Position[]) => l.reduce((n, p) => n + effect(p), 0)

export default function Home() {
  const s = useCollection(), phone = usePhone()
  const [pick, setPick] = useState<number | null>(null)
  const owned = Object.values(s.owned)
  if (owned.length === 0 && s.followed.length === 0) return <Welcome />

  // Le même total que dans le portefeuille et le profil : les cartes et le scellé
  const all = totals(s), total = all.total
  const count = owned.reduce((n, o) => n + o.qty, 0)
  const value = owned.reduce((n, o) => n + (unitValue(o) ?? 0) * o.qty, 0)
  const best = [...owned].filter(o => unitValue(o) != null).sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)).slice(0, 7)
  // En main, la plus chère au milieu, les autres de chaque côté
  const top = best.reduce<typeof best>((l, o, i) => (i % 2 ? [...l, o] : [o, ...l]), [])
  if (best.length > 2) { const m = top.indexOf(best[0]), c = Math.floor(top.length / 2); if (m !== c) [top[m], top[c]] = [top[c], top[m]] }
  const byGame = GAMES.filter(g => g.ready).map(g => ({
    id: g.id, label: g.name,
    value: owned.filter(o => o.card.game === g.id).reduce((n, o) => n + (unitValue(o) ?? 0) * o.qty, 0),
    n: owned.filter(o => o.card.game === g.id).reduce((n, o) => n + o.qty, 0),
  })).filter(p => p.n > 0).sort((a, b) => b.value - a.value)

  // Un seul jeu : la valeur de ses extensions, à la place de celle des jeux
  const sets = new Map<string, { id: string; game: string; name: string; value: number }>()
  for (const o of owned) {
    const x = sets.get(o.card.setId) ?? { id: o.card.setId, game: o.card.game, name: o.card.setName ?? o.card.setId, value: 0 }
    sets.set(o.card.setId, { ...x, value: x.value + (unitValue(o) ?? 0) * o.qty })
  }
  const bySet = [...sets.values()].sort((a, b) => b.value - a.value).slice(0, 4)

  const hist = s.history ?? []
  // L'écart depuis la dernière visite ne compte que les cartes, sinon un coffret ajouté passerait pour un gain
  const onlyCards = hist.length > 0 && hist.every(h => h.cards != null)
  const vOf = (h: (typeof hist)[number]) => (onlyCards ? h.cards! : h.v)
  const prev = hist.length > 1 && (onlyCards || !s.sealed?.length) ? vOf(hist[hist.length - 2]) : null
  const curve = hist.slice(-90).map(h => ({ d: h.d, v: h.v }))
  // Ce qui compte : l'effet en euros sur la collection, pas une carte à 3 centimes qui double
  const moves = positions(s).filter(p => p.kind !== 'sealed' && Math.abs(effect(p)) >= 0.1)
  const ups = moves.filter(p => effect(p) > 0).sort((a, b) => effect(b) - effect(a))
  const downs = moves.filter(p => effect(p) < 0).sort((a, b) => effect(a) - effect(b))
  const recent = [...owned].sort((a, b) => b.addedAt - a.addedAt).slice(0, 10)
  // La carte levée au départ : la plus chère, au milieu de la main
  const at = pick ?? Math.floor(top.length / 2)
  const diff = prev != null ? value - prev : 0
  const moving = (ups.length > 0 || downs.length > 0) && (
        <section className="stack" style={{ gap: 6 }}>
          <div className="sec-h"><h2>{tr('Ce qui bouge dans tes cartes')}</h2>{phone ? <Link to="/investir">{tr('Tout voir')}</Link> : <span className="muted small">{tr('sur 30 jours')}</span>}</div>
          <div className="hm-moves">
            {ups.length > 0 && <div className="panel"><h3>{tr('En hausse')}{ups.length > 0 && <b className="num up">+{fmt(sumUp(ups))}</b>}</h3>{ups.slice(0, 4).map(p => <TradeRow key={p.id} p={p} />)}</div>}
            {downs.length > 0 && <div className="panel"><h3>{tr('En baisse')}{downs.length > 0 && <b className="num down">−{fmt(-sumUp(downs))}</b>}</h3>{downs.slice(0, 4).map(p => <TradeRow key={p.id} p={p} />)}</div>}
          </div>
        </section>
      )

  return (
    <div className="stack fade-in hm" style={{ gap: 34 }}>
      <div className="hm-alerts">
        <RiseAlert s={s} />
        <WishAlert />
        <NewsBar />
      </div>
      {!phone && <NewYearBand />}
      <section className="hh">
        <div className="hh-v">
          <span className="hh-l">{tr('Ta collection vaut')}</span>
          <CountUp value={total} className="value-big" />
          <TotalSplit s={s} />
          {Math.abs(diff) >= 0.01 && <em className={diff > 0 ? 'up' : 'down'}>{diff > 0 ? '+' : '−'}{fmt(Math.abs(diff))} {all.sealed > 0 ? tr('sur tes cartes depuis ta dernière visite') : tr('depuis ta dernière visite')}</em>}
          <p className="pg-facts">
            <span><b>{count}</b> {tr(count > 1 ? 'cartes' : 'carte')}</span>
            {s.followed.length > 0 && <span><b>{s.followed.length}</b> {tr(s.followed.length > 1 ? 'classeurs' : 'classeur')}</span>}
          </p>
          {!phone && curve.length > 1 && <div className="hh-c"><ValueChart points={curve} label="Valeur de la collection" /></div>}
          {!phone && byGame.length === 1 && value > 0 && (
            <ul className="hh-g sets">
              {bySet.map(p => (
                <li key={p.id}><Link to={`/jeux/${p.game}/${encodeURIComponent(p.id)}`}>
                  <span className="ellipsis">{p.name}</span><b className="num">{fmt(p.value)}</b>
                  <span className="bar"><span style={{ width: Math.max(1.5, (p.value / value) * 100) + '%' }} /></span>
                </Link></li>
              ))}
            </ul>
          )}
          {!phone && byGame.length > 1 && value > 0 && (
            <ul className="hh-g">
              {byGame.slice(0, 4).map(p => (
                <li key={p.id}><Link to={`/jeux/${p.id}`}>
                  <GameMark game={p.id} name={p.label} /><b className="num">{fmt(p.value)}</b>
                  <span className="bar"><span style={{ width: Math.max(1.5, (p.value / value) * 100) + '%' }} /></span>
                </Link></li>
              ))}
            </ul>
          )}
        </div>
        <div className="hh-p">
          <Fan top={top} at={at} onPick={setPick} />
          <Link to="/collection" className="btn">{tr('Voir toutes mes cartes')}</Link>
        </div>
      </section>

      <KeepCards />

      {phone && moving}
      {phone && <NewYearBand />}
      <section className="stack">
        <div className="sec-h"><h2>{tr('Mes classeurs')}</h2><Link to={s.followed.length > 6 ? '/classeurs' : '/jeux'}>{tr(s.followed.length > 6 ? 'Tout voir' : 'Nouveau classeur')}</Link></div>
        <BinderTiles s={s} max={6} />
      </section>

      {!phone && moving}

      {!phone && owned.length > 3 && (
        <section className="stack" style={{ gap: 6 }}>
          <div className="sec-h"><h2>{tr('Derniers ajouts')}</h2><Link to="/collection">{tr('Toutes mes cartes')}</Link></div>
          <div className="rail">
            {recent.map(o => (
              <Link key={o.card.key} to={cardUrl(o.card)} className="mini">
                <div className="pic"><CardFace card={o.card} /></div>
                <span className="nm ellipsis">{o.card.name}</span>
                <span className="price-pill">{fmt(unitValue(o))}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {!phone && <><Later><Upcoming /></Later><Later><MarketTop /></Later><PlansStrip /></>}
    </div>
  )
}

function Welcome() {
  const list = useMarket()
  // Le paquet : les cartes les plus chères qui montent en ce moment, sinon une sélection de cartes rares
  const hot = (list ?? []).filter(m => m.card.image && m.price.value != null && (m.trend ?? 0) > 0)
    .sort((a, b) => (b.price.value ?? 0) - (a.price.value ?? 0)).slice(0, 8)
  const deck: DeckCard[] = hot.length >= 4
    ? hot.map(m => ({ key: m.card.key, to: mUrl(m.card), label: m.card.name, sub: `${fmt(m.price.value)}, ${pctText(m.trend!)} ${tr('cette semaine')}`, face: <CardFace card={m.card} big /> }))
    : DEMO
  const games = GAMES.filter(g => (getAppLang() === 'fr' ? ['pokemon', 'onepiece', 'yugioh', 'magic', 'lorcana', 'riftbound', 'swu', 'fftcg', 'fab'] : ['pokemon', 'onepiece', 'yugioh', 'magic', 'lorcana', 'dbfw', 'swu', 'digimon', 'fab']).includes(g.id))
  return (
    <div className="stack fade-in hm vt" style={{ gap: 34 }}>
      <NewYearBand />
      <section className="vt-hero">
        <div className="vt-txt">
          <h1>{tr('Le prix de tes cartes, chaque jour')}</h1>
          <p>{tr('Tes classeurs, tes envies, ce que vaut ta collection.')}</p>
          <LogoRow games={['pokemon', 'onepiece', 'magic', 'yugioh']} more={tr('et {n} autres jeux', { n: pickGames().length - 4 })} />
          <div className="vt-cta">
            <Link to="/ajouter" className="btn primary"><IPlus />{tr('Ajouter ma première carte')}</Link>
            <Link to="/decouvrir" className="btn ghost">{tr('Comment ça marche')}</Link>
          </div>
        </div>
        <Deck className="vt-deck" cards={deck} />
      </section>
      <section className="stack">
        <div className="sec-h"><h2>{tr('Choisis ton jeu')}</h2><Link to="/jeux">{tr('Les {n} jeux', { n: pickGames().length })}</Link></div>
        <div className="gt-grid five">
          {games.map(g => (
            <Link key={g.id} to={`/jeux/${g.id}`} className="gt" aria-label={g.name}>
              <GameFace g={g} />
            </Link>
          ))}
          <Link to="/jeux" className="gt all"><b>{tr('Les {n} jeux', { n: pickGames().length })}</b></Link>
        </div>
      </section>
      <MarketTop />
      <Upcoming />
      <PlansStrip />
      <TrustStrip />
    </div>
  )
}

const TD = (p: string) => `https://assets.tcgdex.net/fr/${p}/high.webp`
/** Le paquet de l'accueil vide : de vraies cartes rares à lancer. */
const DEMO: DeckCard[] = [
  ['sv/sv03.5/199', 'Dracaufeu-ex', '151'],
  ['sv/sv08.5/156', 'Nymphali-ex', 'Évolutions Prismatiques'],
  ['sv/sv08.5/166', 'Ire-Foudre-ex', 'Évolutions Prismatiques'],
  ['sv/sv06.5/082', 'Félicanis-ex', 'Fable Nébuleuse'],
  ['sv/sv08.5/146', 'Pyroli-ex', 'Évolutions Prismatiques'],
  ['me/me01/161', 'Méga-Absol-ex', 'Méga-Évolution'],
].map(([p, name, set]) => ({ key: p, label: name, sub: `Pokémon, ${set}`, to: `/ajouter?q=${encodeURIComponent(name)}`, face: <img src={TD(p)} alt="" draggable={false} /> }))


/** Petite ligne « Nouveau » : une phrase, un lien, et une croix pour ne plus la voir. */
function NewsBar() {
  const [show, setShow] = useState(hasUnseenNews)
  if (!show) return null
  const close = () => { try { localStorage.setItem(SEEN, UPDATES[0].id) } catch { /* rien */ } setShow(false) }
  return (
    <div className="news-bar">
      <span className="small">{tr('Cardora a été mis à jour.')}</span>
      <Link to="/nouveautes" className="link small">{tr('Voir ce qui change')}</Link>
      <button className="news-x" onClick={close} aria-label={tr('Fermer')}>×</button>
    </div>
  )
}
