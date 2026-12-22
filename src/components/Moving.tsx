import { useState, type ReactNode } from 'react'
import { t as tr } from '../lib/i18n'

/** Une bande d'images qui avance doucement, sans fin. Elle s'arrête sous la souris, avec le bouton, et reste fixe
 *  (on la fait glisser au doigt) si l'appareil demande moins de mouvement. */
export function Moving({ children, label, seconds = 60 }: { children: ReactNode; label: string; seconds?: number }) {
  const [stop, setStop] = useState(false)
  return (
    <div className={'mv' + (stop ? ' stop' : '')}>
      <div className="mv-w" role="group" aria-label={label}>
        <div className="mv-l" style={{ animationDuration: `${seconds}s` }}><div>{children}</div><div aria-hidden inert>{children}</div></div>
      </div>
      <button type="button" className="mv-b" onClick={() => setStop(s => !s)} aria-label={stop ? tr('Relancer le défilement') : tr('Arrêter le défilement')}>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden>{stop ? <path d="M8 5v14l11-7z" /> : <path d="M7 5h4v14H7zM13 5h4v14h-4z" />}</svg>
      </button>
    </div>
  )
}
