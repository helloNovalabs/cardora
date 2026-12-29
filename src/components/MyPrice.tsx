import { useState } from 'react'
import { loc, t as tr } from '../lib/i18n'
import { noted, parseEuro, setMine, type Owned } from '../lib/store'
import { toast } from '../lib/toast'
import { ebayRawSold } from './PriceMore'

/** Le montant tel qu'il a été écrit : 12,50 € ne devient pas 13 €. */
const exact = (v: number) => v.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(v) ? 0 : 2 })

/** « Noter mon prix » : pour une carte à soi que personne ne sait chiffrer. Un vrai prix trouvé plus tard passe devant. */
export function MyPrice({ o }: { o: Owned }) {
  const mine = noted(o)
  const [open, setOpen] = useState(false)
  const [v, setV] = useState('')
  const [bad, setBad] = useState(false)
  const n = parseEuro(v)
  const edit = () => { setV(mine ? (Number.isInteger(mine.v) ? String(mine.v) : mine.v.toFixed(2)).replace('.', ',') : ''); setBad(false); setOpen(true) }
  const save = () => {
    if (n == null) { setBad(true); return }
    setMine(o.card.key, n); setOpen(false); toast(tr('Ton prix est noté'))
  }
  const day = mine && new Date(mine.at).toLocaleDateString(loc(), { day: 'numeric', month: 'long', year: 'numeric' })
  if (!open) return mine ? (
    <div className="cp-price my-price">
      <strong>{exact(mine.v)}</strong>
      <p className="muted small">{tr('Ton prix, noté le {d}', { d: day! })} <button type="button" className="link" onClick={edit}>{tr('Changer')}</button></p>
    </div>
  ) : <button type="button" className="btn my-price-add" onClick={edit}>{tr('Noter mon prix')}</button>
  return (
    <form className="yp my-price-form" onSubmit={e => { e.preventDefault(); save() }}>
      <label htmlFor="my-price"><h2>{tr('Combien vaut-elle, en euros ?')}</h2></label>
      <div className="yp-row">
        <input id="my-price" className="field" inputMode="decimal" autoComplete="off" autoFocus placeholder={tr('Par ex. 12')} value={v} aria-invalid={bad} aria-describedby="my-price-help"
          onChange={e => { setV(e.target.value); setBad(false) }} />
        <button className="btn primary">{tr('Enregistrer')}</button>
      </div>
      <p id="my-price-help" className={'tiny ' + (bad ? 'down' : 'muted')} role={bad ? 'alert' : undefined}>{bad ? tr('Écris un montant, par exemple 12,50.') : tr('Pour une seule carte. Ce prix compte dans ta collection, jusqu’à ce que Cardora en trouve un vrai.')}</p>
      <p className="small my-price-links">
        <a className="link" href={ebayRawSold(o.card)} target="_blank" rel="noreferrer">{tr('Voir les ventes sur eBay')}</a>
        {mine && <button type="button" className="link" onClick={() => { setMine(o.card.key, null); setOpen(false); toast(tr('Ton prix est retiré')) }}>{tr('Retirer mon prix')}</button>}
        <button type="button" className="link" onClick={() => setOpen(false)}>{tr('Annuler')}</button>
      </p>
    </form>
  )
}
