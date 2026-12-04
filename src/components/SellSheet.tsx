import { useEffect, useState } from 'react'
import { t as tr } from '../lib/i18n'
import { fmt, sellCard, unitValue, type Owned } from '../lib/store'
import { CardFace } from './CardFace'
import { toast } from '../lib/toast'
import { SetMark } from './Marks'

/** Frais du site de vente, en pourcentage du prix. */
export const FEES: [string, number][] = [['Sans frais', 0], ['Cardmarket', 5], ['eBay', 13], ['Vinted', 0]]
const toNum = (v: string) => { const n = parseFloat(v.replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null }

/** « J'ai vendu cette carte » : combien, à quel prix, sur quel site. Le bénéfice réel est gardé dans Investir. */
export function SellSheet({ o, onClose }: { o: Owned; onClose: () => void }) {
  const [qty, setQty] = useState(1)
  const [price, setPrice] = useState(() => { const v = unitValue(o); return v != null ? String(Math.round(v * 100) / 100).replace('.', ',') : '' })
  const [fee, setFee] = useState(0)
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k); document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [onClose])

  const p = toNum(price)
  const gross = (p ?? 0) * qty
  const fees = Math.round(gross * FEES[fee][1]) / 100
  const net = gross - fees
  const gain = o.buy != null && p != null ? net - o.buy * qty : null
  const ok = p != null && p > 0

  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet sell" role="dialog" aria-modal="true" aria-label={tr('J’ai vendu cette carte')} onClick={e => e.stopPropagation()}>
        <div className="sheet-grip" />
        <div className="sell-top">
          <span className="sell-pic"><CardFace card={o.card} /></span>
          <div>
            <h2>{tr('J’ai vendu cette carte')}</h2>
            <p className="muted small set-line"><SetMark game={o.card.game} setId={o.card.setId} name={o.card.setName} />{o.card.name}, {o.card.setName ?? o.card.setId}</p>
          </div>
        </div>

        {o.qty > 1 && (
          <div className="stack" style={{ gap: 8 }}>
            <span className="kicker">{tr('Combien')}</span>
            <div className="qty-mini">
              <button className="btn sm" onClick={() => setQty(q => Math.max(1, q - 1))} aria-label={tr('Un de moins')}>−</button>
              <b>{qty}</b>
              <button className="btn sm" onClick={() => setQty(q => Math.min(o.qty, q + 1))} aria-label={tr('Un de plus')}>+</button>
              <span className="muted small">{tr('sur {n}', { n: o.qty })}</span>
            </div>
          </div>
        )}

        <label className="stack" style={{ gap: 8 }}>
          <span className="kicker">{tr('Vendue (pour une), en euros')}</span>
          <input className="field" inputMode="decimal" autoFocus value={price} onChange={e => setPrice(e.target.value)} placeholder={tr('Par ex. 40')} />
        </label>

        <div className="stack" style={{ gap: 8 }}>
          <span className="kicker">{tr('Où')}</span>
          <div className="chips wrap">
            {FEES.map(([l, f], i) => <button key={l} className="chip-btn" aria-pressed={fee === i} onClick={() => setFee(i)}>{tr(l)}{f ? ` (${f} %)` : ''}</button>)}
          </div>
        </div>

        <div className="sell-sum">
          <div><span>{tr('Tu touches')}</span><b className="num">{fmt(net)}</b></div>
          {fees > 0 && <div><span>{tr('Frais')}</span><b className="num">−{fmt(fees)}</b></div>}
          {gain != null && <div><span>{tr('Bénéfice')}</span><b className={'num ' + (gain >= 0 ? 'up' : 'down')}>{gain >= 0 ? '+' : '−'}{fmt(Math.abs(gain))}</b></div>}
          {o.buy == null && <p className="muted tiny">{tr('Note ce que tu l’avais payée (onglet Ma carte) pour voir ton bénéfice.')}</p>}
        </div>

        <div className="row" style={{ gap: 10 }}>
          <button className="btn ghost" style={{ marginLeft: 'auto' }} onClick={onClose}>{tr('Annuler')}</button>
          <button className="btn primary" disabled={!ok} onClick={() => { sellCard(o.card.key, qty, p!, fees); onClose(); toast(gain != null ? tr('Vente enregistrée, bénéfice {g}', { g: (gain >= 0 ? '+' : '−') + fmt(Math.abs(gain)) }) : tr('Vente enregistrée'), { img: o.card.image }) }}>{tr('Enregistrer la vente')}</button>
        </div>
      </div>
    </div>
  )
}
