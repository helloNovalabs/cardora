import { useEffect, useMemo, useState } from 'react'
import { t as tr, tn } from '../lib/i18n'
import { fmt, unitValue, useCollection, type Owned } from '../lib/store'
import { toast } from '../lib/toast'
import { CardFace } from './CardFace'
import { Sheet } from './Sheet'

const KEY = 'cardora-vente'
/** Les cartes choisies et le prix demandé (vide : le prix du jour). */
type Picked = Record<string, string>
const saved = (): Picked | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') as Picked | null } catch { return null } }
const num = (v: string) => { const n = parseFloat(v.replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null }
const round = (n: number) => (n < 10 ? Math.round(n * 2) / 2 || 0.5 : Math.round(n))
export const askOf = (o: Owned, v?: string): number => num(v ?? '') ?? o.sell ?? round(unitValue(o) ?? 0)

/** Le message à coller dans une annonce ou une discussion. */
export function saleText(list: { o: Owned; ask: number }[]): string {
  const line = ({ o, ask }: { o: Owned; ask: number }) => `• ${o.card.name}${[o.card.setName, o.card.number && `n° ${o.card.number}`, o.grade && `${o.grade.by} ${o.grade.g}`].filter(Boolean).map(x => ', ' + x).join('')} : ${fmt(ask)}`
  return [tr('À vendre :'), ...list.map(line), '', tr('Total : {p}', { p: fmt(list.reduce((n, x) => n + x.ask, 0)) })].join('\n')
}

/** Ma liste de vente : on coche, on change le prix, on envoie. Au début : les cartes avec un prix de vente, puis les doubles. */
export function SaleList({ onClose }: { onClose: () => void }) {
  const col = useCollection(), [q, setQ] = useState('')
  const all = useMemo(() => Object.values(col.owned).sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)), [col.owned])
  const [on, setOn] = useState<Picked>(() => saved() ?? Object.fromEntries(all.filter(o => o.sell != null || o.qty > 1).slice(0, 20).map(o => [o.card.key, ''])))
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(on)) } catch { /* plein */ } }, [on])
  const mine = all.filter(o => o.card.key in on), list = mine.map(o => ({ o, ask: askOf(o, on[o.card.key]) })), t = q.trim().toLowerCase()
  const rest = all.filter(o => !(o.card.key in on) && (!t || `${o.card.name} ${o.card.setName ?? ''}`.toLowerCase().includes(t)))
  const flip = (k: string) => setOn(s => { const { [k]: had, ...r } = s; return had == null ? { ...s, [k]: '' } : r })
  const send = async () => {
    const text = saleText(list)
    try {
      if (matchMedia('(pointer: coarse)').matches && navigator.share) await navigator.share({ text })
      else { await navigator.clipboard.writeText(text); toast(tr('Liste copiée. Colle-la dans un message ou une annonce.')) }
    } catch (e) { if ((e as Error).name !== 'AbortError') toast(tr('Impossible de copier la liste.'), { tone: 'down' }) }
  }
  const row = (o: Owned, k: boolean) => (
    <li key={o.card.key}>
      <label><input type="checkbox" checked={k} onChange={() => flip(o.card.key)} /><span className="p"><CardFace card={o.card} /></span>
        <span className="t"><b>{o.card.name}</b><small>{[o.grade && `${o.grade.by} ${o.grade.g}`, o.card.setName, o.qty > 1 && `× ${o.qty}`].filter(Boolean).join(', ')}</small></span></label>
      {k ? <input className="field num" inputMode="decimal" aria-label={tr('Prix demandé pour {c}, en euros', { c: o.card.name })} placeholder={String(askOf(o)).replace('.', ',')} value={on[o.card.key]} onChange={e => setOn(s => ({ ...s, [o.card.key]: e.target.value }))} />
        : <span className="num muted">{fmt(unitValue(o))}</span>}
    </li>)
  return (
    <Sheet title={tr('Ma liste de vente')} onClose={onClose} foot={<>
      <span className="sl-sum">{tn(list.length, '{n} carte', '{n} cartes')}<b className="num">{fmt(list.reduce((n, x) => n + x.ask, 0))}</b></span>
      <button type="button" className="btn primary" disabled={!list.length} onClick={send}>{tr('Envoyer la liste')}</button></>}>
      <div className="stack sale" style={{ gap: 14 }}>
        {mine.length > 0 && <ul className="sale-l">{mine.map(o => row(o, true))}</ul>}
        <input className="field" value={q} onChange={e => setQ(e.target.value)} placeholder={tr('Ajouter une carte de ma collection')} aria-label={tr('Ajouter une carte de ma collection')} />
        <ul className="sale-l">{rest.slice(0, t ? 40 : 12).map(o => row(o, false))}</ul>
      </div>
    </Sheet>
  )
}
