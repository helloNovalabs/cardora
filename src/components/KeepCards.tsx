import { useState } from 'react'
import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { hasSession } from '../lib/gateState'
import { readClosed, shouldRemind, thingsOf, writeClosed } from '../lib/keepCards'
import { useCollection } from '../lib/store'
import { useAccount } from '../lib/sync'

/** Sans compte, la collection n'existe que sur l'appareil : on le dit, une fois, sans bloquer. */
export function KeepCards() {
  const acc = useAccount(), has = thingsOf(useCollection())
  const [closed, setClosed] = useState(readClosed)
  if (acc.email || hasSession() || !shouldRemind(has, closed, Date.now())) return null
  const close = () => { const c = { at: Date.now(), n: has.cards + has.sealed }; writeClosed(c); setClosed(c) }
  return (
    <aside className="keep" aria-label={tr('Mon compte')}>
      <Link to="/compte?creer=1">
        <b>{tr('Ta collection n’est que sur cet appareil')}</b>
        <span className="link">{tr('Crée un compte gratuit pour ne pas la perdre')}</span>
      </Link>
      <button type="button" className="news-x" onClick={close} aria-label={tr('Fermer')}>×</button>
    </aside>
  )
}
