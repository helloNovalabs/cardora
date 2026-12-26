import { loc, t as tr } from '../lib/i18n'
import { fmt } from '../lib/store'
import type { Price } from '../lib/types'

/** Le prix écrit. La version la moins chère d'une carte, ou son annonce la moins chère, n'est pas son prix : « dès 12 € ». */
export const priceText = (p?: Price | null) => (p?.est === 'min' || p?.est === 'like' || p?.est === 'ask' ? tr('dès {p}', { p: fmt(p.value, p.currency) }) : p?.est === 'jp' || p?.est === 'west' ? `≈ ${fmt(p.value, p.currency)}` : fmt(p?.value, p?.currency))
/** Ce qu'il faut savoir d'un prix qui n'est pas celui du jour. */
export const EST_TEXT: Record<NonNullable<Price['est']>, string> = {
  sale: 'Pas de vente récente : c’est son dernier prix de vente connu.',
  ask: 'Aucune vente connue : c’est le prix demandé dans l’annonce la moins chère. Le vrai prix peut être bien plus bas.',
  min: 'Aucune vente connue de cette version. Le prix affiché est celui de la version la moins chère de la même carte : celle-ci peut valoir bien plus.',
  like: 'Aucune vente connue de cette carte. Le prix affiché est celui de la carte du même nom la moins chère : un simple repère, elle peut valoir bien plus.',
  jp: 'Aucun prix connu pour les cartes chinoises. C’est celui de la même carte en japonais : un simple repère, la chinoise peut se vendre moins cher.',
  west: 'Aucun prix connu pour les cartes chinoises. C’est celui de la même carte vendue en Europe : un simple repère, la chinoise peut se vendre moins cher.',
  shop: 'C’est le prix neuf, vendue à l’unité par Panini. D’occasion, elle peut se vendre moins cher, ou plus cher si elle est très demandée.',
  part: 'C’est le verso de deux cartes à assembler, il ne se vend pas seul. Le prix affiché est celui de la moins chère des deux.',
}

const FROM: Record<string, string> = {
  Cardmarket: 'Ventes en Europe (Cardmarket)',
  TCGplayer: 'Ventes aux États-Unis (TCGplayer)',
  'TCGplayer, cette édition': 'Ventes aux États-Unis (TCGplayer)',
  'Cardmarket et TCGplayer': 'Ventes en Europe et aux États-Unis',
}
/** D'où vient le prix, et de quel jour : « Ventes en Europe (Cardmarket), 23 décembre ». Sans date connue, la source seule. */
export function PriceSource({ price }: { price: Price }) {
  const at = price.updated ? new Date(price.updated.length === 10 ? price.updated + 'T12:00' : price.updated) : null
  const day = at && !Number.isNaN(at.getTime()) ? at.toLocaleDateString(loc(), { day: 'numeric', month: 'long', ...(price.est ? { year: 'numeric' } : {}) }) : ''
  const src = price.source.replace(/\s*\(via .*\)$/, '')
  const from = price.est ? tr(price.source) : FROM[src] ? tr(FROM[src]) : src
  return <p className="muted tiny price-src">{from}{day && `, ${day}`}</p>
}
