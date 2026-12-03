import { hideToast, useToast } from '../lib/toast'
import { ICheck } from './Icons'

export function Toaster() {
  const t = useToast()
  if (!t) return null
  return (
    <div key={t.id} className={'toaster' + (t.tone === 'down' ? ' down' : '')} role="status" aria-live="polite">
      {t.img ? <img src={t.img} alt="" /> : <span className="toaster-ic"><ICheck /></span>}
      <span>{t.text}</span>
      {t.action && <button type="button" onClick={() => { t.action!.run(); hideToast() }}>{t.action.label}</button>}
    </div>
  )
}
