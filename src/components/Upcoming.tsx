import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { gameMeta, pokeTcgGroups } from '../lib/games'
import { t as tr } from '../lib/i18n'
import { tcgSets } from '../lib/tcg'
import { NEW_GAMES, pickUpcoming, type Upcoming as U } from '../lib/upcoming'
import { GameLogo } from './Logos'

/** Les jeux dont on suit les sorties (TCGplayer annonce les extensions quelques mois avant). */
const FOLLOW = ['pokemon', 'onepiece', 'magic', 'yugioh', 'lorcana', 'riftbound', 'dbfw', 'swu', 'gundam', 'digimon', 'fab', 'unionarena', 'naruto']
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']

const when = (d: string) => {
  const m = MOIS[Number(d.slice(5, 7)) - 1]
  return d.length === 7 ? `${tr(m)} ${d.slice(0, 4)}` : `${Number(d.slice(8, 10))} ${tr(m)} ${d.slice(0, 4)}`
}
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
      .then(byGame => { if (live) setList(pickUpcoming(byGame, NEW_GAMES, today).slice(0, 14)) })
    return () => { live = false }
  }, [])
  if (list && list.length === 0) return null
  return (
    <section className="stack up-sec">
      <div className="sec-h"><h2>{tr('Bientôt')}</h2><span className="muted small">{tr('Les prochaines sorties')}</span></div>
      <div className="up-rail">
        {(list ?? Array.from({ length: 6 }, () => null)).map((u, i) => u ? (
          <Link key={u.game + u.name} to={href(u)} className={'up-card' + (u.newGame ? ' new' : '')}>
            <span className="up-logo"><GameLogo game={u.game} /></span>
            {u.newGame && <span className="up-new">{tr('Nouveau jeu')}</span>}
            <b className="up-name">{u.name.replace(/^([A-Z]{2,4}-?\d+[a-z]?):\s*/, '$1 · ')}</b>
            {u.note && <span className="muted tiny">{tr(u.note)}</span>}
            <span className="up-when"><span>{when(u.date)}</span>{u.date.length > 7 && <em>{tr(days(u.date) > 1 ? 'dans {n} jours' : 'demain', { n: days(u.date) })}</em>}</span>
          </Link>
        ) : <span key={i} className="up-card skel" />)}
      </div>
    </section>
  )
}
