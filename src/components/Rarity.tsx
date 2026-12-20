import { rarityLabel } from '../lib/frNames'
import { t as tr } from '../lib/i18n'

type Mark = { s: 'dot' | 'diamond' | 'star'; n: number; c?: 'gold' | 'silver' | 'pink' | 'rgb' }
/** Le symbole imprimé en bas de la carte Pokémon, d'après sa rareté (fiches françaises ou anglaises). */
const MARKS: [RegExp, Mark][] = [
  [/^(commune|common)$/, { s: 'dot', n: 1 }],
  [/^(peu commune|uncommon)$/, { s: 'diamond', n: 1 }],
  [/rgb/, { s: 'star', n: 1, c: 'rgb' }],
  [/(sp[eé]ciale rare|special illustration)/, { s: 'star', n: 2, c: 'gold' }],
  [/illustration rare/, { s: 'star', n: 1, c: 'gold' }],
  [/hyper/, { s: 'star', n: 3, c: 'gold' }],
  [/(chromatique ultra|shiny ultra)/, { s: 'star', n: 2, c: 'pink' }],
  [/(shiny|chromatique|high-tech|ace spec)/, { s: 'star', n: 1, c: 'pink' }],
  [/(ultra|full art|mega attack|futuristic|secret)/, { s: 'star', n: 2, c: 'silver' }],
  [/double/, { s: 'star', n: 2 }],
  [/pikachu/, { s: 'star', n: 1, c: 'gold' }],
  [/rare/, { s: 'star', n: 1 }],
]
/** De la plus courante à la plus rare, pour ranger les filtres. */
const RANK = [/^(commune|common)$/, /^(peu commune|uncommon)$/, /^rare$/, /^(rare holo|holo rare)$/, /pikachu/, /double/, /high-tech|ace spec/, /ultra|full art/, /^illustration rare/, /sp[eé]ciale rare|special illustration/, /mega attack|futuristic/, /hyper/, /rgb/]
export const rarityRank = (r: string) => { const i = RANK.findIndex(re => re.test(r.toLowerCase())); return i < 0 ? 6.5 : i }

export const rarityName = (r: string) => (/^(none|sans raret[eé])$/i.test(r) ? tr('Sans rareté') : rarityLabel(r))

export function RarityMark({ r }: { r: string }) {
  const m = MARKS.find(([re]) => re.test(r.toLowerCase()))?.[1]
  if (!m) return null
  return (
    <span className={'rmk ' + (m.c ?? '')} aria-hidden>
      {Array.from({ length: m.n }, (_, i) => (
        <svg key={i} viewBox="0 0 12 12">
          {m.s === 'dot' ? <circle cx="6" cy="6" r="4" /> : m.s === 'diamond' ? <path d="M6 1 11 6 6 11 1 6z" /> : <path d="m6 .8 1.6 3.4 3.7.5-2.7 2.6.7 3.7L6 9.2 2.7 11l.7-3.7L.7 4.7l3.7-.5z" />}
        </svg>
      ))}
    </span>
  )
}

/** Le dos d'une petite carte aux couleurs de la version : on reconnaît une Reverse ou une Masterball sans lire. */
export function VersionMark({ v }: { v: string }) {
  const ball = /ball$/.test(v)
  return (
    <span className={'vmk v-' + v} aria-hidden>
      {ball ? <svg viewBox="0 0 12 12"><circle cx="6" cy="6" r="4.2" /><path d="M1.8 6h8.4" /><circle className="c" cx="6" cy="6" r="1.2" /></svg>
        : v === 'reverse-energie' ? <svg viewBox="0 0 12 12"><path className="f" d="M7 1 2.8 6.8h2.7L5 11l4.2-5.8H6.5z" /></svg>
        : v === 'first' ? <b>1</b> : null}
    </span>
  )
}
