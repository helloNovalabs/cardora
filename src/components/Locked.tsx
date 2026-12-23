import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { t as tr } from '../lib/i18n'
import { TIER_NAME, type Paid } from '../lib/plusInfo'

/** Ce qui est dans une autre formule : une phrase et un lien, jamais un écran bloqué. */
export function Locked({ tier, children }: { tier: Paid; children: ReactNode }) {
  return <p className="locked small"><span>{children}</span> <Link to="/formules" className="link">{tr('Voir {f}', { f: TIER_NAME[tier] })}</Link></p>
}
