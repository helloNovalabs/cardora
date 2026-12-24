import { loc, t as tr } from '../lib/i18n'
import type { Price } from '../lib/types'

/** D'où vient le prix, et de quel jour : « Cardmarket, 23 décembre ». Sans date connue, la source seule. */
export function PriceSource({ price }: { price: Price }) {
  const at = price.updated ? new Date(price.updated.length === 10 ? price.updated + 'T12:00' : price.updated) : null
  const day = at && !Number.isNaN(at.getTime()) ? at.toLocaleDateString(loc(), { day: 'numeric', month: 'long' }) : ''
  const from = price.source === 'Cardmarket et TCGplayer' ? tr('Cardmarket et TCGplayer') : price.source.replace(/\s*\(via .*\)$/, '')
  return <p className="muted tiny price-src">{from}{day && `, ${day}`}</p>
}
