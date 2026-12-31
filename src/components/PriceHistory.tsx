import { SOLD_AT, isSold } from '../lib/priceAvg'
import { useEffect, useMemo, useState } from 'react'
import { useRights } from '../lib/plus'
import { Locked } from './Locked'
import { t as tr } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import type { Price } from '../lib/types'
import { Seg, ValueChart } from './Visuals'

type Pt = { d: string; v: number }
const RANGES: [string, number][] = [['1m', 31], ['6m', 183], ['1a', 366], ['all', Infinity]]
const NAMES: Record<string, string> = { '1m': '1 mois', '6m': '6 mois', '1a': '1 an', all: 'Tout' }
const cache = new Map<string, Pt[]>()

/** Les prix relevés chaque matin par Cardora pour cette carte (table price_history). */
export function useHistory(key: string, cur: 'EUR' | 'USD') {
  const { history } = useRights()
  const [pts, setPts] = useState<Pt[] | null>(() => cache.get(key) ?? null)
  useEffect(() => {
    let live = true
    supabase.from('price_history').select('d,v,cur').eq('card_key', key).order('d').limit(5000)
      .then(({ data }) => {
        const l = (data ?? []).filter(r => r.cur === cur).map(r => ({ d: r.d as string, v: Number(r.v) }))
        cache.set(key, l)
        if (live) setPts(l)
      }, () => live && setPts([]))
    return () => { live = false }
  }, [key, cur])
  // La formule de la personne : 30 jours, 6 mois ou tout
  return useMemo(() => { if (!pts || history === Infinity) return pts; const from = new Date(Date.now() - history * 864e5).toLocaleDateString('sv-SE'); return pts.filter(p => p.d >= from) }, [pts, history])
}

/** La courbe du prix sur plusieurs mois. Tant qu'il y a moins de 2 jours relevés, on dit que ça démarre. */
export function PriceHistory({ cardKey, price, tracked, sealed }: { cardKey: string; price: Price | null; tracked: boolean; sealed?: boolean }) {
  const cur = price?.currency ?? 'EUR'
  const raw = useHistory(cardKey, cur), k = price?.k ?? 1
  // Prix fixé d'après les ventes eBay : la courbe repart du jour où il a été fixé
  const hist = raw && isSold(price) ? raw.filter(p => p.d > (price?.updated ?? SOLD_AT)) : raw && k !== 1 ? raw.map(p => ({ ...p, v: p.v * k })) : raw
  const { history } = useRights(), ranges = RANGES.filter(r => r[1] <= history + 1)
  const [asked, setRange] = useState('6m'), range = ranges.some(r => r[0] === asked) ? asked : ranges[ranges.length - 1][0]

  const all = useMemo(() => {
    const l = [...(hist ?? [])]
    const today = new Date().toLocaleDateString('sv-SE')
    // Le prix du moment complète la courbe s'il est plus récent que le dernier relevé
    if (price?.value != null && (!l.length || l[l.length - 1].d < today)) l.push({ d: today, v: price.value })
    return l
  }, [hist, price?.value])

  // Pas encore de courbe : rien pour une carte non suivie (pas de bloc vide), une phrase pour une carte suivie
  if (!hist) return null
  if (all.length < 3) {
    // Les moyennes du marché font déjà une petite courbe juste en dessous
    if ((!tracked && !isSold(price)) || price?.avg30 || price?.avg7) return null
    return (
      <>
        <h3 className="small ph-title">{tr('Historique du prix')}</h3>
        <p className="muted tiny ph-start">{sealed ? tr('Cardora relève le prix de ce produit chaque matin : la courbe se remplit à partir de maintenant.') : tr('Cardora relève le prix de cette carte chaque matin : la courbe sur plusieurs mois se remplit à partir de maintenant.')}</p>
      </>
    )
  }

  const days = RANGES.find(r => r[0] === range)![1]
  const from = new Date(Date.now() - days * 864e5).toLocaleDateString('sv-SE')
  const pts = days === Infinity ? all : all.filter(p => p.d >= from)
  const shown = pts.length >= 2 ? pts : all.slice(-2)
  const first = shown[0].v, last = shown[shown.length - 1].v
  const ch = first ? ((last - first) / first) * 100 : 0

  return (
    <>
    <h3 className="small ph-title">{tr('Historique du prix')}</h3>
    <div className="ph stack" style={{ gap: 10 }}>
      <div className="row between wrap" style={{ gap: 10 }}>
        <span className="small">
          <b className={ch >= 0 ? 'up' : 'down'}>{ch >= 0 ? '+' : '−'}{Math.abs(ch).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %</b>
          <span className="muted"> {tr('sur la période')}</span>
        </span>
        {ranges.length > 1 && <Seg value={range} onChange={setRange} options={ranges.map(([k]) => [k, tr(NAMES[k])] as [string, string])} />}
      </div>
      <ValueChart points={shown} currency={cur} label={sealed ? tr('Prix du produit') : tr('Prix de la carte')} />
      {history < 100 ? <Locked tier="plus">{tr('Ta formule montre 30 jours.')}</Locked> : history !== Infinity && <Locked tier="ultra">{tr('Ta formule montre 6 mois.')}</Locked>}
    </div>
    </>
  )
}
