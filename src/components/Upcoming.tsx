import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { gameMeta, pokeTcgGroups } from '../lib/games'
import { dayMonth, getAppLang, monthName, t as tr } from '../lib/i18n'
import { frSets, isFr, setToFr } from '../lib/frNames'
import { tcgSets } from '../lib/tcg'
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
        const l = pickUpcoming(byGame, NEW_GAMES, today).slice(0, 14)
        if (!isFr()) { if (live) setList(l); return }
        // Le nom français de l'extension quand il est déjà annoncé
        const none = new Map<string, string>()
        const [pk, lo] = await Promise.all([frSets('pokemon').catch(() => none), frSets('lorcana').catch(() => none)])
        if (live) setList(l.map(u => { const m = u.game === 'pokemon' ? pk : u.game === 'lorcana' ? lo : null; if (!m || u.newGame) return u; const n = setToFr(u.name, m); const code = u.name.match(/^[A-Z]{2,4}\d+: /)?.[0] ?? ''; return { ...u, name: code + n } }))
      })
    return () => { live = false }
  }, [])
  if (list && list.length === 0) return null
  return (
    <section className="stack up-sec">
      <div className="sec-h"><h2>{tr('Bientôt')}</h2><span className="muted small">{tr('Les prochaines sorties')}</span></div>
      <div className="up-rail">
        {(list ?? Array.from({ length: 6 }, () => null)).map((u, i) => u ? (
          <Link key={u.game + u.name} to={href(u)} className={'up-card' + (u.newGame ? ' new' : '')}>
            <span className="up-d">
              {u.date.length > 7 ? <><strong className="num">{Number(u.date.slice(8, 10))}</strong><span>{monthName(Number(u.date.slice(5, 7)))}<small>{u.date.slice(0, 4)}</small></span></> : <span>{when(u.date)}</span>}
            </span>
            <span className="up-logo"><GameLogo game={u.game} /></span>
            <b className="up-name">{splitCode(u.name).code && <i className="up-code">{splitCode(u.name).code}</i>}{splitCode(u.name).name}</b>
            <span className="up-when">{u.newGame ? tr('Nouveau jeu') : u.date.length > 7 ? tr(days(u.date) > 1 ? 'dans {n} jours' : 'demain', { n: days(u.date) }) : ''}</span>
          </Link>
        ) : <span key={i} className="up-card skel" />)}
      </div>
    </section>
  )
}
