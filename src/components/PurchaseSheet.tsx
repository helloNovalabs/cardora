import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { t as tr } from '../lib/i18n'
import { recordPurchase } from '../lib/purchase'
import { fmt, getState, langFor, toEur } from '../lib/store'
import { toast } from '../lib/toast'
import type { Card, Price } from '../lib/types'
import { CardFace } from './CardFace'
import { LangPicker } from './Lang'
import { SetMark } from './Marks'

const toNum = (v: string) => { const n = parseFloat(v.replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null }
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** « Je l'ai achetée » : prix payé (prérempli avec le prix du jour), combien, langue, date. Range la carte et la retire des envies. */
export function PurchaseSheet({ card, price, onClose }: { card: Card; price: Price | null; onClose: () => void }) {
  const now = toEur(price)
  const [paid, setPaid] = useState(now != null ? String(Math.round(now * 100) / 100).replace('.', ',') : '')
  const [qty, setQty] = useState(1)
  const [lang, setLang] = useState<string | undefined>(() => getState().owned[card.key]?.lang ?? langFor(card))
  const today = isoDay(new Date())
  const [day, setDay] = useState(today)
  const wished = !!getState().wish?.[card.key]
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k); document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [onClose])

  const p = toNum(paid)
  const ok = p != null && /^\d{4}-\d{2}-\d{2}$/.test(day) && day <= today
  const save = () => {
    recordPurchase(card, price, { paid: p!, qty, lang, at: new Date(day + 'T12:00:00').getTime() })
    onClose()
    toast(tr('{c} ajoutée à ta collection', { c: card.name }), { img: card.image || undefined })
  }

  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet sell" role="dialog" aria-modal="true" aria-label={tr('Je l’ai achetée')} onClick={e => e.stopPropagation()}>
        <div className="sheet-grip" />
        <div className="sell-top">
          <span className="sell-pic"><CardFace card={card} /></span>
          <div>
            <h2>{tr('Je l’ai achetée')}</h2>
            <p className="muted small set-line"><SetMark game={card.game} setId={card.setId} name={card.setName} />{card.name}, {card.setName ?? card.setId}</p>
          </div>
        </div>

        <label className="stack" style={{ gap: 8 }}>
          <span className="kicker">{tr('Payée (pour une), en euros')}</span>
          <input className="field" inputMode="decimal" autoFocus value={paid} onChange={e => setPaid(e.target.value)} placeholder={tr('Par ex. 40')} />
          {now != null && <span className="muted tiny">{tr('Prix du jour : {v}', { v: fmt(now) })}</span>}
        </label>

        <div className="stack" style={{ gap: 8 }}>
          <span className="kicker">{tr('Combien')}</span>
          <div className="qty-mini">
            <button className="btn sm" onClick={() => setQty(q => Math.max(1, q - 1))} aria-label={tr('Un de moins')}>−</button>
            <b>{qty}</b>
            <button className="btn sm" onClick={() => setQty(q => Math.min(99, q + 1))} aria-label={tr('Un de plus')}>+</button>
          </div>
        </div>

        <div className="row wrap" style={{ gap: 14, alignItems: 'end' }}>
          <div className="stack" style={{ gap: 8 }}>
            <span className="kicker">{tr('Langue')}</span>
            <LangPicker value={lang} onChange={setLang} />
          </div>
          <label className="stack" style={{ gap: 8 }}>
            <span className="kicker">{tr('Date d’achat')}</span>
            <input className="field" type="date" value={day} max={today} onChange={e => setDay(e.target.value)} style={{ height: 44 }} />
          </label>
        </div>

        <div className="sell-sum">
          <div><span>{tr('Total payé')}</span><b className="num">{fmt((p ?? 0) * qty)}</b></div>
          {wished && <p className="muted tiny">{tr('Elle sort de tes envies et rejoint ta collection.')}</p>}
        </div>

        <div className="row" style={{ gap: 10 }}>
          <button className="btn ghost" style={{ marginLeft: 'auto' }} onClick={onClose}>{tr('Annuler')}</button>
          <button className="btn primary" disabled={!ok} onClick={save}>{tr('Ajouter à ma collection')}</button>
        </div>
      </div>
    </div>
  )
}

/** Le bouton « Je l'ai achetée » et sa fiche. */
export function BoughtButton({ card, price, className = 'btn sm ghost' }: { card: Card; price: Price | null | undefined; className?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className={className} onClick={() => setOpen(true)}>{tr('Je l’ai achetée')}</button>
      {/* Posée sur la page entière : dans un onglet ou une tuile animés, elle serait mal placée */}
      {open && createPortal(<PurchaseSheet card={card} price={price ?? null} onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}
