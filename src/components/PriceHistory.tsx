import { useEffect, useMemo, useState } from 'react'
import { t as tr, loc } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import { fmt } from '../lib/store'
import type { Price } from '../lib/types'
import { Seg, ValueChart } from './Visuals'

type Pt = { d: string; v: number }
const RANGES: [string, number][] = [['1m', 31], ['6m', 183], ['1a', 366], ['all', Infinity]]
const cache = new Map<string, Pt[]>()

/** Les prix relevés chaque matin par Cardora pour cette carte (table price_history). */
export function useHistory(key: string, cur: 'EUR' | 'USD') {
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
  return pts
}

/** La courbe du prix sur plusieurs mois. Tant qu'il y a moins de 2 jours relevés, on dit que ça démarre. */
export function PriceHistory({ cardKey, price, tracked }: { cardKey: string; price: Price | null; tracked: boolean }) {
  const cur = price?.currency ?? 'EUR'
  const raw = useHistory(cardKey, cur), k = price?.k ?? 1
  const hist = raw && k !== 1 ? raw.map(p => ({ ...p, v: p.v * k })) : raw
  const [range, setRange] = useState('6m')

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
    if (!tracked) return null
    return (
      <>
        <h3 className="small ph-title">{tr('Historique du prix')}</h3>
        <p className="muted tiny ph-start">{tr('Cardora relève le prix de cette carte chaque matin : la courbe sur plusieurs mois se remplit à partir de maintenant.')}</p>
      </>
    )
  }

  const days = RANGES.find(r => r[0] === range)![1]
  const from = new Date(Date.now() - days * 864e5).toLocaleDateString('sv-SE')
  const pts = days === Infinity ? all : all.filter(p => p.d >= from)
  const shown = pts.length >= 2 ? pts : all.slice(-2)
  const first = shown[0].v, last = shown[shown.length - 1].v
  const ch = first ? ((last - first) / first) * 100 : 0
  const vals = shown.map(p => p.v)
  const since = new Date(all[0].d + 'T12:00').toLocaleDateString(loc(), { month: 'short', year: 'numeric' })

  return (
    <>
    <h3 className="small ph-title">{tr('Historique du prix')}</h3>
    <div className="ph stack" style={{ gap: 10 }}>
      <div className="row between wrap" style={{ gap: 10 }}>
        <span className="small">
          <b className={ch >= 0 ? 'up' : 'down'}>{ch >= 0 ? '+' : '−'}{Math.abs(ch).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %</b>
          <span className="muted"> {tr('sur la période')}</span>
        </span>
        <Seg value={range} onChange={setRange} options={[['1m', tr('1 mois')], ['6m', tr('6 mois')], ['1a', tr('1 an')], ['all', tr('Tout')]]} />
      </div>
      <ValueChart points={shown} currency={cur} label={tr('Prix de la carte')} />
      <dl className="cp-figs">
        <div><dt>{tr('Plus haut')}</dt><dd>{fmt(Math.max(...vals), cur)}</dd></div>
        <div><dt>{tr('Plus bas')}</dt><dd>{fmt(Math.min(...vals), cur)}</dd></div>
        <div><dt>{tr('Suivie depuis')}</dt><dd>{since}</dd></div>
      </dl>
    </div>
    </>
  )
}
