import { useEffect, useState } from 'react'
import { t as tr, loc } from '../lib/i18n'
import type { Variant } from '../lib/games'
import { fmt, money, USD_TO_EUR } from '../lib/store'
import { isSport } from '../lib/sport'
import type { Card } from '../lib/types'
import { GradeTag } from './Marks'

/** Les prix selon la version imprimée, chez Cardmarket (euros) et TCGplayer (dollars), côte à côte. */
export function Variants({ list }: { list: Variant[] }) {
  const rows = list.filter(v => v.cm != null || v.tp != null)
  if (rows.length === 0) return null
  return (
    <div className="pm-block">
      <h3 className="small">{tr('Selon la version')}</h3>
      <div className="pm-table" role="table">
        <div className="pm-row head" role="row"><span>{tr('Version')}</span><span>Cardmarket<small>{tr('Tendance')}</small></span><span>TCGplayer<small>{tr('Prix du marché')}</small></span></div>
        {rows.map(v => (
          <div key={v.label} className="pm-row" role="row">
            <span>{tr(v.label)}</span>
            <b className="num">{v.cm != null ? fmt(v.cm) : '—'}</b>
            <b className="num">{v.tp != null ? <>{fmt(v.tp * USD_TO_EUR)}<small>{money(v.tp, 'USD')}</small></> : '—'}</b>
          </div>
        ))}
      </div>
    </div>
  )
}

export type Graded = Record<string, { median: number; count: number; last?: string }>
type Resp = { grades: Graded | null; at?: string; missing?: boolean; limit?: boolean; error?: string }
const memo = new Map<number, Resp>()

/** Les ventes eBay d'un produit TCGplayer, par note. Une seule demande par carte et par visite. */
const asked = new Map<number, Promise<Resp>>()
export function gradedSales(tp: number): Promise<Resp> {
  if (!asked.has(tp)) asked.set(tp, fetch(`/api/graded?tp=${tp}`).then(x => (x.ok ? x.json() : { grades: null, error: 'source' }))
    .catch(() => ({ grades: null, error: 'source' })).then((d: Resp) => { memo.set(tp, d); return d }))
  return asked.get(tp)!
}
/** Les ventes eBay des cartes gradées, par société et par note (Pokémon, via Pokémon Price Tracker). */
export function useGraded(tp: number | undefined) {
  const [r, setR] = useState<Resp | null>(() => (tp ? memo.get(tp) ?? null : null))
  useEffect(() => {
    if (!tp) { setR(null); return }
    if (memo.has(tp)) { setR(memo.get(tp)!); return }
    let live = true
    setR(null)
    void gradedSales(tp).then(d => { if (live) setR(d) })
    return () => { live = false }
  }, [tp])
  return r
}

const ORDER = ['PSA 10', 'PSA 9', 'PSA 8', 'PSA 7', 'CGC 10', 'CGC 9.5', 'CGC 9', 'BGS 10', 'BGS 9.5', 'BGS 9', 'SGC 10', 'SGC 9.5', 'SGC 9', 'TAG 10', 'ACE 10']
const rank = (k: string) => { const i = ORDER.indexOf(k); return i < 0 ? 100 : i }
/** Sport : le numéro seul ne dit rien sur eBay, on donne la marque et la saison (« Topps 2024-2025 »). */
export const sportWords = (set = '') => [set.match(/topps|panini|futera|upper deck|leaf/i)?.[0], set.match(/20\d\d(-\d{2,4})?/)?.[0]].filter(Boolean).join(' ') || set
/** Les ventes terminées de la carte sur eBay (non gradée : on écarte les annonces PSA, CGC, BGS…). */
export const ebayRawSold = (card: Card) => `https://www.ebay.fr/sch/i.html?_nkw=${encodeURIComponent(`${card.name} ${isSport(card.game) ? sportWords(card.setName) : card.number} -psa -cgc -bgs -sgc`)}&LH_Sold=1&LH_Complete=1`
const ebaySold = (card: Card, grade: string) => `https://www.ebay.fr/sch/i.html?_nkw=${encodeURIComponent(`${card.name} ${card.number} ${grade}`)}&LH_Sold=1&LH_Complete=1`

/** Combien elle vaut gradée : la médiane des ventes eBay pour chaque note. */
export function GradedPrices({ card, data, mine }: { card: Card; data: Resp | null; mine?: string }) {
  const [all, setAll] = useState(false)
  const pokemon = card.game === 'pokemon' || card.game === 'pokemonjp'
  const grades = Object.entries(data?.grades ?? {}).sort((a, b) => rank(a[0]) - rank(b[0]) || b[1].count - a[1].count)
  const shown = all ? grades : grades.slice(0, 6)

  return (
    <div className="pm-block">
      <h3 className="small">{tr('Gradée, elle vaut')}</h3>
      {!pokemon ? (
        <p className="muted small">{tr('Pas encore de prix gradés gratuits pour ce jeu. Regarde les ventes réelles sur eBay :')}</p>
      ) : !data ? (
        <div className="pm-grades">{Array.from({ length: 3 }, (_, i) => <div key={i} className="skel" style={{ height: 76, borderRadius: 12 }} />)}</div>
      ) : grades.length === 0 ? (
        <p className="muted small">
          {data.missing || data.error || data.limit ? tr('Regarde à combien elle se vend gradée sur eBay :') : tr('Pas assez de ventes gradées de cette carte pour donner un prix. Regarde les ventes réelles sur eBay :')}
        </p>
      ) : (
        <>
          <div className="pm-grades">
            {shown.map(([k, g]) => (
              <a key={k} className={'pm-grade' + (k === mine ? ' mine' : '')} href={ebaySold(card, k)} target="_blank" rel="noreferrer">
                <span className="pm-grade-k"><GradeTag by={k.split(' ')[0]} g={k.split(' ').slice(1).join(' ')} />{k === mine && <em>{tr('la tienne')}</em>}</span>
                <b className="num">{fmt(g.median * USD_TO_EUR)}</b>
                <small>{tr(g.count > 1 ? '{n} ventes' : '{n} vente', { n: g.count })}{g.last ? `, ${new Date(g.last + 'T12:00').toLocaleDateString(loc(), { day: 'numeric', month: 'short' })}` : ''}</small>
              </a>
            ))}
          </div>
          {grades.length > 6 && <button className="link small" onClick={() => setAll(a => !a)}>{all ? tr('Moins de notes') : tr('Toutes les notes ({n})', { n: grades.length })}</button>}
          <p className="muted tiny">{tr('Prix médian des ventes réelles sur eBay (dollars convertis en euros), source Pokémon Price Tracker. Touche une note pour voir les ventes.')}</p>
        </>
      )}
      {(!pokemon || grades.length === 0) && (
        <div className="row wrap" style={{ gap: 8 }}>
          {['PSA 10', 'PSA 9', 'CGC 10', 'BGS 9.5', 'SGC 10', 'PCA 10'].map(g => <a key={g} className="grade-link" href={ebaySold(card, g)} target="_blank" rel="noreferrer" aria-label={tr('Ventes {g} sur eBay', { g })}><GradeTag by={g.split(' ')[0]} g={g.split(' ')[1]} /></a>)}
        </div>
      )}
    </div>
  )
}
