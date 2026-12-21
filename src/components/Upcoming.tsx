import { useEffect, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { gameColor, gameMeta, pokeTcgGroups } from '../lib/games'
import { dayMonth, getAppLang, monthName, t as tr } from '../lib/i18n'
import { frSets, isFr, setToFr } from '../lib/frNames'
import { tcgCover, tcgCoverCached, tcgSets } from '../lib/tcg'
import { NEW_GAMES, pickUpcoming, type Upcoming as U } from '../lib/upcoming'
import { GameLogo } from './Logos'
import { splitCode } from '../lib/setMark'

/** Les jeux dont on suit les sorties (TCGplayer annonce les extensions quelques mois avant). */
const FOLLOW = ['pokemon', 'onepiece', 'magic', 'yugioh', 'lorcana', 'riftbound', 'dbfw', 'swu', 'gundam', 'digimon', 'fab', 'unionarena', 'naruto']
const when = (d: string) => (d.length === 7 ? `${monthName(Number(d.slice(5, 7)))} ${d.slice(0, 4)}` : `${dayMonth(d)}${getAppLang() === 'en' ? ',' : ''} ${d.slice(0, 4)}`)
const days = (d: string) => Math.ceil((new Date((d.length === 7 ? d + '-01' : d) + 'T12:00:00').getTime() - Date.now()) / 864e5)
function href(u: U) {
  if (u.newGame) return `/jeux/${u.game}`
  if (u.game === 'pokemon') return pokeTcgGroups().has(u.id ?? '') ? `/jeux/pokemon/tcg-${u.id}` : '/jeux/pokemon'
  if (['magic', 'yugioh', 'lorcana'].includes(u.game)) return `/jeux/${u.game}`
  return `/jeux/${u.game}/${u.id}`
}

/** Accueil : les prochaines extensions et les nouveaux jeux, avec le compte à rebours. */
export function Upcoming() {
  const [list, setList] = useState<U[] | null>(null)
  useEffect(() => {
    let live = true
    const today = new Date().toISOString().slice(0, 10)
    Promise.all(FOLLOW.map(g => tcgSets(gameMeta(g)!.tcg!).then(sets => ({ game: g, sets })).catch(() => ({ game: g, sets: [] }))))
      .then(async byGame => {
        const l = pickUpcoming(byGame, NEW_GAMES, today).slice(0, 30)
        if (!isFr()) { if (live) setList(l); return }
        // Le nom français de l'extension quand il est déjà annoncé
        const none = new Map<string, string>()
        const [pk, lo] = await Promise.all([frSets('pokemon').catch(() => none), frSets('lorcana').catch(() => none)])
        if (live) setList(l.map(u => { const m = u.game === 'pokemon' ? pk : u.game === 'lorcana' ? lo : null; if (!m || u.newGame) return u; const n = setToFr(u.name, m); const code = u.name.match(/^[A-Z]{2,4}\d+: /)?.[0] ?? ''; return { ...u, name: code + n } }))
      })
    return () => { live = false }
  }, [])
  const [game, setGame] = useState<string | null>(null)
  if (list && list.length === 0) return null
  const games = [...new Set((list ?? []).map(u => u.game))]
  const only = (list ?? []).filter(u => !game || u.game === game)
  // La prochaine extension en grand, les suivantes à côté ; un nouveau jeu se montre à sa date
  const dated = [...only].sort((a, b) => a.date.localeCompare(b.date))
  const [first, ...rest] = dated
  return (
    <section className="stack up-sec" style={{ gap: 14 }}>
      <div className="sec-h"><h2>{tr('Les prochaines sorties')}</h2></div>
      {games.length > 1 && (
        <div className="up-games" role="group" aria-label={tr('Jeu')}>
          <button className="chip-btn" aria-pressed={!game} onClick={() => setGame(null)}>{tr('Tout')}</button>
          {games.map(g => <button key={g} className={g === game ? 'on' : ''} aria-pressed={g === game} aria-label={gameMeta(g)?.name} onClick={() => setGame(x => (x === g ? null : g))}><GameLogo game={g} /></button>)}
        </div>
      )}
      {!list && <div className="skel" style={{ height: 330, borderRadius: 28 }} />}
      {first && (
        <div className="up-wrap">
          <Next key={first.game + first.name} u={first} />
          {rest.length > 0 && <div className="up-row">{rest.map(u => <Later key={u.game + u.name} u={u} />)}</div>}
        </div>
      )}
    </section>
  )
}

/** Le booster ou la boîte de l'extension annoncée (vide si la photo n'est pas encore sortie). */
function useCover(u: U) {
  const cat = gameMeta(u.game)?.tcg
  const [src, setSrc] = useState(() => (cat && u.id ? tcgCoverCached(cat, u.id) ?? '' : ''))
  useEffect(() => {
    if (!cat || !u.id || src) return
    let live = true
    tcgCover(cat, u.id).then(x => { if (live) setSrc(x) }).catch(() => {})
    return () => { live = false }
  }, [cat, u.id, src])
  return src
}
function Cover({ u, big = false }: { u: U; big?: boolean }) {
  const src = useCover(u)
  const [bad, setBad] = useState(false)
  return <span className="up-pic" style={{ '--gc': gameColor(u.game) } as CSSProperties}>{src && !bad ? <img src={big ? src.replace('_400w', '_in_1000x1000') : src} alt="" loading="lazy" draggable={false} onError={() => setBad(true)} /> : <GameLogo game={u.game} />}</span>
}
const Name = ({ u }: { u: U }) => { const s = splitCode(u.name); return <>{s.code && <i className="up-code">{s.code}</i>}{s.name}</> }
const wait = (u: U) => (u.date.length > 7 ? tr(days(u.date) > 1 ? 'dans {n} jours' : 'demain', { n: days(u.date) }) : '')

function Next({ u }: { u: U }) {
  const n = days(u.date)
  return (
    <article className="up-next" style={{ '--gc': gameColor(u.game) } as CSSProperties}>
      <Link to={href(u)} aria-hidden tabIndex={-1}><Cover u={u} big /></Link>
      <div>
        <GameLogo game={u.game} />
        <h3><Name u={u} /></h3>
        {u.date.length > 7 && n > 0 ? <p className="up-count"><b className="num">{n}</b><span>{tr(n > 1 ? 'jours à attendre' : 'jour à attendre')}<small>{tr('Sort le {d}', { d: when(u.date) })}</small></span></p> : <p className="up-count"><span>{u.newGame ? tr('Nouveau jeu') : ''}<small>{when(u.date)}</small></span></p>}
        <div className="row wrap" style={{ gap: 10 }}>
          {u.id && <Link to={`/boutique/rayons?jeu=${u.game}&ext=${u.id}`} className="btn primary">{tr('Voir les précommandes')}</Link>}
          <Link to={href(u)} className="btn">{tr('Voir les cartes')}</Link>
        </div>
      </div>
    </article>
  )
}
function Later({ u }: { u: U }) {
  return (
    <Link to={href(u)} className="up-l">
      <Cover u={u} />
      <span className="up-lt"><b><Name u={u} /></b><small>{when(u.date)}</small><em>{u.newGame ? tr('Nouveau jeu') : wait(u)}</em></span>
    </Link>
  )
}
