import { t as tr } from '../lib/i18n'
import type { CSSProperties } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { wasSeen } from '../lib/seen'
import { fmt, ownedInSet, unitValue, useCollection } from '../lib/store'
import { CardFace } from '../components/CardFace'
import { MarketRail, MarketTicker, pctText, url as mUrl, useMarket } from '../components/Market'
import { GAMES, gameName } from '../lib/games'
import { CardWall } from '../components/CardWall'
import { IPlus } from '../components/Icons'
import { CountUp } from '../components/Brand'
import { WishAlert } from '../components/InvestTools'
import { GradeTag } from '../components/Marks'
import { Deck, type DeckCard } from '../components/Deck'
import { GameLogo, GAME_LOGO, TrustStrip } from '../components/Logos'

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
  const diff = prev != null ? value + (s.sealed?.reduce((n, x) => n + (x.value ?? x.buy ?? 0) * x.qty, 0) ?? 0) - prev : 0

  return (
    <div className="stack fade-in hm" style={{ gap: 34 }}>
      <WishAlert />
      <section className={'hm-hero' + (top.length ? '' : ' solo')}>
        <div className="hm-val">
          <span>{s.sealed?.length ? tr('Tes cartes valent') : tr('Ta collection vaut')}</span>
          <CountUp value={value} className="value-big" />
          {Math.abs(diff) >= 0.01 && <em className={diff > 0 ? 'up' : 'down'}>{diff > 0 ? '+' : '−'}{fmt(Math.abs(diff))} {tr('depuis ta dernière visite')}</em>}
          <p>
            <b>{count}</b> {tr(count > 1 ? 'cartes' : 'carte')}<i /><b>{s.followed.length}</b> {tr(s.followed.length > 1 ? 'classeurs' : 'classeur')}
            {best && <><i />{tr('la plus chère')} <b>{fmt(unitValue(best))}</b></>}
          </p>
          {count > 0 && <Link to="/collection" className="link hm-all">{tr('Voir toutes mes cartes')}</Link>}
          {byGame.length > 1 && value > 0 && (
            <div className="hm-mix" aria-label={byGame.map(p => `${p.label} ${fmt(p.value)}`).join(', ')}>
              {byGame.map(p => <span key={p.label} title={`${p.label} : ${fmt(p.value)}`} style={{ flexGrow: Math.max(p.value, value * .02), background: p.color }} />)}
            </div>
          )}
        </div>
        {top.length > 0 && (
          <Deck className="hm-deck" cards={top.slice(0, 8).map((o, i): DeckCard => ({
            key: o.card.key, to: cardUrl(o.card), label: o.card.name,
            sub: `${i + 1}${i ? 'e' : 're'} ${tr('plus chère')}, ${o.grade?.value != null ? fmt(o.grade.value) : fmt(o.price?.value, o.price?.currency)}`,
            face: <CardFace card={o.card} big />,
          }))} />
        )}
      </section>

      <TrustStrip compact />

      <section className="stack">
        <div className="sec-h"><h2>{tr('Mes classeurs')}</h2><Link to="/jeux">{tr('Nouveau classeur')}</Link></div>
        {s.followed.length === 0 ? (
          <Link to="/jeux" className="hm-none">{tr('Ouvre une extension et touche « Suivre ce classeur » : tu verras ici ta progression.')}</Link>
        ) : (
          <div className="hm-binders">
            {s.followed.map(f => {
              const mine = ownedInSet(s, f.game, f.setId)
              const worth = mine.reduce((n, o) => n + (unitValue(o) ?? 0) * o.qty, 0)
              const pct = f.total ? Math.min(100, (mine.length / f.total) * 100) : 0
              const peek = [...mine].sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)).slice(0, 3)
              return (
                <Link key={f.game + f.setId} to={`/jeux/${f.game}/${encodeURIComponent(f.setId)}`} className="hm-binder">
                  <span className="peek">
                    {peek.map(o => <span key={o.card.key}><CardFace card={o.card} /></span>)}
                    {peek.length === 0 && f.logo && <img className="lg" src={f.logo} alt="" loading="lazy" style={f.game === 'magic' ? { filter: 'invert(1)' } : undefined} />}
                  </span>
                  <span className="txt">
                    <b className="ellipsis">{f.name}</b>
                    <small>{gameName(f.game)}{worth > 0 ? `, ${fmt(worth)}` : ''}</small>
                  </span>
                  <strong>{Math.round(pct)} %</strong>
                  <span className="bar"><span style={{ width: pct + '%' }} /></span>
                  <small className="cnt">{mine.length} / {f.total || '?'}</small>
                </Link>
              )
            })}
          </div>
        )}
      </section>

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
                <span className="price-pill">{o.grade?.value != null ? fmt(o.grade.value) : fmt(o.price?.value, o.price?.currency)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <MarketRail />
      <Maker />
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
  const games = GAMES.filter(g => GAME_LOGO[g.id] && !['pokemonjp', 'dbs', 'foot', 'f1', 'vanguard', 'sorcery'].includes(g.id))
  return (
    <div className="stack fade-in hm vt" style={{ gap: 34 }}>
      <MarketTicker />
      <section className="vt-hero">
        <CardWall columns={6} />
        <div className="vt-txt">
          <h1>{tr('Le prix de tes cartes, chaque jour')}</h1>
          <p>{tr('Pokémon, One Piece, Magic, Yu-Gi-Oh! et {n} autres jeux. Tes classeurs, tes envies, ce que vaut ta collection.', { n: GAMES.length - 4 })}</p>
          <div className="vt-cta">
            <Link to="/ajouter" className="btn primary"><IPlus />{tr('Ajouter ma première carte')}</Link>
            <Link to="/decouvrir" className="btn ghost">{tr('Comment ça marche')}</Link>
          </div>
        </div>
        <Deck className="vt-deck" cards={deck} />
      </section>
      <section className="stack">
        <div className="sec-h"><h2>{tr('Choisis ton jeu')}</h2><Link to="/jeux">{tr('Les {n} jeux', { n: GAMES.length })}</Link></div>
        <div className="vt-games">
          {games.map(g => (
            <Link key={g.id} to={`/jeux/${g.id}`} className="vt-game" style={{ '--gc': g.color } as CSSProperties}>
              {g.art && <span className="vt-art" style={{ backgroundImage: `url("${g.art}")` }} />}
              <GameLogo game={g.id} name={g.name} />
            </Link>
          ))}
          <Link to="/jeux" className="vt-game all"><b>{tr('Les {n} jeux', { n: GAMES.length })}</b><small>{tr('Lorcana, Riftbound, foot, F1…')}</small></Link>
        </div>
      </section>
      <MarketRail />
      <TrustStrip />
      <Maker />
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

/** Tout en bas : « Un projet de » + logo BRILVA Labs. */
function Maker() {
  return (
    <div className="maker">
      <span>{tr('Un projet de')}</span>
      <img src="/brand/brilva-labs-blanc.png" alt="BRILVA Labs" width={132} height={79} loading="lazy" />
    </div>
  )
}
