import { fmt, totals, type State } from '../lib/store'
import { t as tr } from '../lib/i18n'

/** Le détail sous le total : les cartes d'un côté, le scellé de l'autre. Rien s'il n'y a que l'un des deux. */
export function TotalSplit({ s }: { s: State }) {
  const t = totals(s)
  if (!(t.cards > 0 && t.sealed > 0)) return null
  return <span className="tsplit"><span>{tr('Cartes')} <b className="num">{fmt(t.cards)}</b></span><span>{tr('Scellé')} <b className="num">{fmt(t.sealed)}</b></span></span>
}
