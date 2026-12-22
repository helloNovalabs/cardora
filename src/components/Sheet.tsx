import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { t as tr } from '../lib/i18n'

/** Un panneau qui monte du bas au téléphone (au centre sur ordinateur). `foot` reste toujours visible en bas. */
export function Sheet({ title, onClose, children, foot }: { title: string; onClose: () => void; children: ReactNode; foot?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null, prev = document.body.style.overflow
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current() }
    window.addEventListener('keydown', k)
    document.body.style.overflow = 'hidden'
    box.current?.focus()
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev; back?.focus?.() }
  }, [])
  return createPortal(
    <div className="sheet-bg sh" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={box} className="sheet sh-box" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <header className="sh-top"><h2>{title}</h2><button type="button" className="sh-x" onClick={onClose} aria-label={tr('Fermer')}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg></button></header>
        <div className="sh-body">{children}</div>
        {foot && <footer className="sh-foot">{foot}</footer>}
      </div>
    </div>, document.body)
}
