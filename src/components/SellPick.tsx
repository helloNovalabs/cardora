import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { t as tr } from '../lib/i18n'
import { fmt, unitValue, useCollection, type Owned } from '../lib/store'
import { CardFace } from './CardFace'
import { ISearch } from './Icons'
import { SellSheet } from './SellSheet'

/** « Noter une vente » depuis le journal : on choisit une carte de sa collection, puis son prix de vente. */
export function SellPick({ onClose }: { onClose: () => void }) {
  const s = useCollection()
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<Owned | null>(null)
  const all = useMemo(() => Object.values(s.owned).sort((a, b) => (unitValue(b) ?? 0) - (unitValue(a) ?? 0)), [s.owned])
  const t = q.trim().toLowerCase()
  const list = all.filter(o => !t || `${o.card.name} ${o.card.setName ?? ''} ${o.card.number ?? ''}`.toLowerCase().includes(t)).slice(0, 40)
  useEffect(() => {
    if (picked) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k); document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [onClose, picked])
  return createPortal(picked ? <SellSheet o={picked} onClose={onClose} /> : (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet jl-pick" role="dialog" aria-modal="true" aria-label={tr('Quelle carte as-tu vendue ?')} onClick={e => e.stopPropagation()}>
        <div className="sheet-grip" />
        <h2>{tr('Quelle carte as-tu vendue ?')}</h2>
        <div className="search"><ISearch /><input className="field" autoFocus placeholder={tr('Carte ou extension')} aria-label={tr('Chercher')} value={q} onChange={e => setQ(e.target.value)} /></div>
        {list.length ? (
          <div className="jl-cards">
            {list.map(o => (
              <button key={o.card.key} type="button" onClick={() => setPicked(o)} aria-label={`${o.card.name}, ${o.card.setName ?? ''}, ${fmt(unitValue(o))}`}>
                <CardFace card={o.card} /><b className="ellipsis">{o.card.name}</b><small className="num">{fmt(unitValue(o))}</small>
              </button>
            ))}
          </div>
        ) : <p className="muted small">{tr(all.length ? 'Aucune carte de ta collection ne correspond.' : 'Ta collection est vide.')}</p>}
        <button className="btn" onClick={onClose}>{tr('Annuler')}</button>
      </div>
    </div>
  ), document.body)
}
