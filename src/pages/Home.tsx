import { hasUnseenNews, SEEN, UPDATES } from '../lib/news'
import { useState } from 'react'
import { t as tr } from '../lib/i18n'
import { Link, Navigate } from 'react-router-dom'
import { wasSeen } from '../lib/seen'
import { fmt, unitValue, useCollection } from '../lib/store'
import { BinderTiles } from '../components/Binders'
import { CardFace } from '../components/CardFace'
import { MarketRail, MarketTicker, pctText, url as mUrl, useMarket } from '../components/Market'
import { GAMES, PICK_GAMES } from '../lib/games'
import { CardWall } from '../components/CardWall'
import { IPlus } from '../components/Icons'
import { CountUp } from '../components/Brand'
import { WishAlert } from '../components/InvestTools'
import { GradeTag } from '../components/Marks'
import { Deck, type DeckCard } from '../components/Deck'
import { TrustStrip } from '../components/Logos'
import { GameFace } from '../components/GameFace'
import { LogoRow } from '../components/Logos'
import { Showcase } from '../components/Showcase'
import { Upcoming } from '../components/Upcoming'
import { ValueChart } from '../components/Visuals'
import { TradeRow } from '../components/Trade'
import { positions } from '../lib/portfolio'

const cardUrl = (c: { game: string; setId: string; id: string }) => `/carte/${c.game}/${encodeURIComponent(c.setId)}/${encodeURIComponent(c.id)}`

export default function Home() {
  const s = useCollection()
  const owned = Object.values(s.owned)
  if (owned.length === 0 && s.followed.length === 0) return wasSeen() || (s.sealed ?? []).length ? <Welcome /> : <Navigate to="/decouvrir" replace />

  const count = owned.reduce((n, o) => n + o.qty, 0)
  const value = owned.reduce((n, o) => n + (unitValue(o) ?? 0) * o.qty, 0)
  const top = [...owned].filter(o => unitValue(o) != null).sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)).slice(0, 10)
  const best = top[0]
  const byGame = GAMES.filter(g => g.ready).map(g => ({
    label: g.name, color: g.color,
    value: owned.filter(o => o.card.game === g.id).reduce((n, o) => n + (unitValue(o) ?? 0) * o.qty, 0),
    n: owned.filter(o => o.card.game === g.id).reduce((n, o) => n + o.qty, 0),
  })).filter(p => p.n > 0).sort((a, b) => b.value - a.value)

  const hist = s.history ?? []
  const prev = hist.length > 1 ? hist[hist.length - 2].v : null
  const curve = hist.slice(-90).map(h => ({ d: h.d, v: h.v }))
  const moves = positions(s).filter(p => p.kind !== 'sealed' && p.ch30 != null && Math.abs(p.ch30) >= 1)
  const ups = moves.filter(p => p.ch30! > 0).sort((a, b) => b.ch30! - a.ch30!).slice(0, 5)
  const downs = moves.filter(p => p.ch30! < 0).sort((a, b) => a.ch30! - b.ch30!).slice(0, 5)
  const recent = [...owned].sort((a, b) => b.addedAt - a.addedAt).slice(0, 10)
  const diff = prev != null ? value + (s.sealed?.reduce((n, x) => n + (x.value ?? x.buy ?? 0) * x.qty, 0) ?? 0) - prev : 0

  return (
    <div className="stack fade-in hm" style={{ gap: 34 }}>
      <WishAlert />
      <NewsBar />
      <section className={'hm-hero' + (top.length ? '' : ' solo')}>
        <div className="hm-val">
          <span>{s.sealed?.length ? tr('Tes cartes valent') : tr('Ta collection vaut')}</span>
          <CountUp value={value} className="value-big" />
          {Math.abs(diff) >= 0.01 && <em className={diff > 0 ? 'up' : 'down'}>{diff > 0 ? '+' : '−'}{fmt(Math.abs(diff))} {tr('depuis ta dernière visite')}</em>}
          <p>
            <span><b>{count}</b> {tr(count > 1 ? 'cartes' : 'carte')}</span>
            <span><b>{s.followed.length}</b> {tr(s.followed.length > 1 ? 'classeurs' : 'classeur')}</span>
            {best && <span>{tr('la plus chère')} <b>{fmt(unitValue(best))}</b></span>}
          </p>
          {count > 0 && <Link to="/collection" className="link hm-all">{tr('Voir toutes mes cartes')}</Link>}
          {curve.length > 1 && <div className="hm-curve"><ValueChart points={curve} label="Valeur de la collection" /></div>}
          {byGame.length > 1 && value > 0 && (
            <div className="hm-mix" aria-label={byGame.map(p => `${p.label} ${fmt(p.value)}`).join(', ')}>
              {byGame.map(p => <span key={p.label} title={`${p.label} : ${fmt(p.value)}`} style={{ flexGrow: Math.max(p.value, value * .02), background: p.color }} />)}
            </div>
          )}
        </div>
        {top.length > 0 && (
          <Deck className="hm-deck" cards={top.slice(0, 8).map((o, i): DeckCard => ({
            key: o.card.key, to: cardUrl(o.card), label: o.card.name,
            sub: `${i + 1}${i ? 'e' : 're'} ${tr('plus chère')}, ${fmt(unitValue(o))}`,
            face: <CardFace card={o.card} big />,
          }))} />
        )}
      </section>

      <section className="stack">
        <div className="sec-h"><h2>{tr('Mes classeurs')}</h2><Link to={s.followed.length > 6 ? '/classeurs' : '/jeux'}>{tr(s.followed.length > 6 ? 'Tout voir' : 'Nouveau classeur')}</Link></div>
        <BinderTiles s={s} max={6} />
      </section>

      {(ups.length > 0 || downs.length > 0) && (
        <section className="stack" style={{ gap: 6 }}>
          <div className="sec-h"><h2>{tr('Ce qui bouge dans tes cartes')}</h2><span className="muted small">{tr('sur 30 jours')}</span></div>
          <div className="hm-moves">
            <div className="panel"><h3>{tr('En hausse')}</h3>{ups.length ? ups.map(p => <TradeRow key={p.id} p={p} />) : <p className="muted small">{tr('Rien en hausse pour l’instant.')}</p>}</div>
            <div className="panel"><h3>{tr('En baisse')}</h3>{downs.length ? downs.map(p => <TradeRow key={p.id} p={p} />) : <p className="muted small">{tr('Rien en baisse pour l’instant.')}</p>}</div>
          </div>
        </section>
      )}

      {top.length > 3 && (
        <section className="stack" style={{ gap: 6 }}>
          <div className="sec-h"><h2>{tr('Mes cartes les plus chères')}</h2><Link to="/collection">{tr('Toutes mes cartes')}</Link></div>
          <div className="rail">
            {top.map((o, i) => (
              <Link key={o.card.key} to={cardUrl(o.card)} className="mini">
                <div className="pic">
                  <CardFace card={o.card} />
                  {o.grade && <GradeTag by={o.grade.by} g={o.grade.g} size="xs" className="on-card" />}
                  <span className={'rank' + (i === 0 ? ' r1' : '')}>{i + 1}</span>
                </div>
                <span className="nm ellipsis">{o.card.name}{o.qty > 1 ? ` ×${o.qty}` : ''}</span>
                <span className="price-pill">{fmt(unitValue(o))}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {owned.length > 3 && (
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

      <MarketRail />
      <Upcoming />
      <TrustStrip />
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
  const games = GAMES.filter(g => ['pokemon', 'onepiece', 'yugioh', 'magic', 'lorcana', 'dbfw', 'swu', 'digimon', 'fab'].includes(g.id))
  return (
    <div className="stack fade-in hm vt" style={{ gap: 34 }}>
      <MarketTicker />
      <section className="vt-hero">
        <CardWall columns={6} />
        <div className="vt-txt">
          <h1>{tr('Le prix de tes cartes, chaque jour')}</h1>
          <p>{tr('Tes classeurs, tes envies, ce que vaut ta collection.')}</p>
          <LogoRow games={['pokemon', 'onepiece', 'magic', 'yugioh']} more={tr('et {n} autres jeux', { n: PICK_GAMES.length - 4 })} />
          <div className="vt-cta">
            <Link to="/ajouter" className="btn primary"><IPlus />{tr('Ajouter ma première carte')}</Link>
            <Link to="/decouvrir" className="btn ghost">{tr('Comment ça marche')}</Link>
          </div>
        </div>
        <Deck className="vt-deck" cards={deck} />
      </section>
      <Showcase />
      <Upcoming />
      <section className="stack">
        <div className="sec-h"><h2>{tr('Choisis ton jeu')}</h2><Link to="/jeux">{tr('Les {n} jeux', { n: PICK_GAMES.length })}</Link></div>
        <div className="gt-grid five">
          {games.map(g => (
            <Link key={g.id} to={`/jeux/${g.id}`} className="gt" aria-label={g.name}>
              <GameFace g={g} />
            </Link>
          ))}
          <Link to="/jeux" className="gt all"><b>{tr('Les {n} jeux', { n: PICK_GAMES.length })}</b></Link>
        </div>
      </section>
      <MarketRail />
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
      <span className="small"><b>{tr('Nouveau')}</b> {tr('Des nouveautés sont arrivées dans Cardora.')}</span>
      <Link to="/nouveautes" className="link small">{tr('Voir')}</Link>
      <button className="news-x" onClick={close} aria-label={tr('Fermer')}>×</button>
    </div>
  )
}
