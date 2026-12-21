import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { listSets } from '../lib/games'
import { getPokeLang } from '../lib/pokeLang'
import type { GameId, SetInfo } from '../lib/types'

/** Dans une extension : ses sous-séries (Collection Classique, Galerie…), ou l'extension principale si on est dans une sous-série. */
export function SubSets({ game, setId }: { game: GameId; setId: string }) {
  const [links, setLinks] = useState<{ to: SetInfo; main: boolean }[]>([])
  useEffect(() => {
    if (game !== 'pokemon') return
    let live = true
    listSets('pokemon').then(all => {
      const me = all.find(x => x.id === setId)
      if (!me || !live) return
      const parent = me.parent ? all.find(x => x.id === me.parent) : undefined
      const kids = (me.subs ?? []).map(k => all.find(x => x.id === k.id)).filter((x): x is SetInfo => !!x)
      setLinks([...(parent ? [{ to: parent, main: true }] : []), ...kids.map(k => ({ to: k, main: false }))])
    }).catch(() => {})
    return () => { live = false }
  }, [game, setId])
  if (!links.length) return null
  return (
    <div className="subsets">
      {links.map(({ to, main }) => (
        <Link key={to.id} to={`/jeux/${game}/${encodeURIComponent(to.id)}`} className="subset">
          <small>{tr(main ? 'Extension principale' : 'Va avec cette extension')}</small>
          <b>{to.name}{to.lang && to.lang !== getPokeLang() && <span className="lang-tag" title={tr('Cartes en anglais')}>EN</span>}</b>
          <span className="muted small">{tr(to.total > 1 ? '{n} cartes' : '{n} carte', { n: to.total })}</span>
        </Link>
      ))}
    </div>
  )
}
