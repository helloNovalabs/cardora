import { useEffect, useState, type ReactNode } from 'react'
import { t as tr } from '../lib/i18n'
import { savePerson, useFriends } from '../lib/friends'
import { toast } from '../lib/toast'

/** Un interrupteur sur toute une ligne. */
export function Switch({ on, set, children }: { on: boolean; set: (v: boolean) => void; children: ReactNode }) {
  return <label className="sw"><span>{children}</span><input type="checkbox" role="switch" checked={on} onChange={e => set(e.target.checked)} /></label>
}

/** Mes amis voient mes cartes, ou pas. Répond tout de suite, et revient en arrière si l'enregistrement rate. */
export function ShowCards() {
  const { me, hasGroups } = useFriends(), on = !!me?.show
  const [v, setV] = useState(on)
  useEffect(() => setV(on), [on])
  const flip = async (to: boolean) => { setV(to); const e = await savePerson({ show: to }); if (e) { setV(!to); toast(tr(e), { tone: 'down' }) } }
  return <Switch on={v} set={flip}>{hasGroups ? tr('Mes amis et mes groupes voient mes cartes et mes envies') : tr('Mes amis voient mes cartes et mes envies')}<small>{tr('Jamais ce que tu as payé, tes ventes ni ton budget.')}</small></Switch>
}
