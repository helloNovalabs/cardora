import { loc, t as tr } from '../lib/i18n'
import { fmt } from '../lib/store'
import type { Price } from '../lib/types'

/** Le prix écrit. La version la moins chère d'une carte n'est qu'un minimum : « dès 12 € ». */
export const priceText = (p?: Price | null) => (p?.est === 'min' || p?.est === 'like' ? tr('dès {p}', { p: fmt(p.value, p.currency) }) : fmt(p?.value, p?.currency))
/** Ce qu'il faut savoir d'un prix qui n'est pas celui du jour. */
export const EST_TEXT: Record<NonNullable<Price['est']>, string> = {
  sale: 'Plus en vente en ce moment : c’est son dernier prix de vente connu.',
  ask: 'Aucune vente connue : c’est le prix demandé dans la dernière annonce vue. Le vrai prix peut être bien plus bas.',
  min: 'Aucune vente connue de cette version. Le prix affiché est celui de la version la moins chère de la même carte : celle-ci peut valoir bien plus.',
  like: 'Aucune vente connue de cette carte. Le prix affiché est celui de la carte du même nom la moins chère : un simple repère, elle peut valoir bien plus.',
  part: 'C’est le verso de deux cartes à assembler, il ne se vend pas seul. Le prix affiché est celui de la moins chère des deux.',
}

/** D'où vient le prix, et de quel jour : « Cardmarket, 23 décembre ». Sans date connue, la source seule. */
export function PriceSource({ price }: { price: Price }) {
  const at = price.updated ? new Date(price.updated.length === 10 ? price.updated + 'T12:00' : price.updated) : null
  const day = at && !Number.isNaN(at.getTime()) ? at.toLocaleDateString(loc(), { day: 'numeric', month: 'long', ...(price.est ? { year: 'numeric' } : {}) }) : ''
  const from = price.source === 'Cardmarket et TCGplayer' ? tr('Cardmarket et TCGplayer') : price.est ? tr(price.source) : price.source.replace(/\s*\(via .*\)$/, '')
  return <p className="muted tiny price-src">{from}{day && `, ${day}`}</p>
}
