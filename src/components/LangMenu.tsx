import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Flag } from './Flag'

export type LangOption = { code: string; label: string; tag?: string; /** Le drapeau à montrer à côté du nom (voir Flag.tsx). */ flag?: string }

/** Le seul choix de langue de Cardora : un bouton, une petite liste.
 *  La liste est posée au-dessus de toute la page (portail), collée au bouton, sans jamais sortir de l'écran :
 *  aucun bloc voisin ne peut plus passer devant elle. */
export function LangMenu({ value, options, onChange, label, short = false, up = false, placeholder }: { value: string; options: LangOption[]; onChange: (code: string) => void; label: string; short?: boolean; up?: boolean; placeholder?: string }) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<CSSProperties | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  // Place la liste sous le bouton (ou au-dessus s'il n'y a pas la place), alignée à gauche, dans l'écran.
  useLayoutEffect(() => {
    if (!open) { setPos(null); return }
    const place = () => {
      const b = ref.current?.querySelector('.lm-btn')?.getBoundingClientRect()
      if (!b) return
      const vw = window.innerWidth, vh = window.innerHeight, w = 200, gap = 6, m = 8
      const h = Math.min(380, listRef.current?.scrollHeight ?? 380)
      const below = vh - b.bottom - gap - m, above = b.top - gap - m
      const goUp = up ? above >= Math.min(h, 160) || above > below : below < Math.min(h, 160) && above > below
      const left = Math.max(m, Math.min(b.left, vw - w - m))
      const maxHeight = Math.max(120, Math.min(380, goUp ? above : below))
      setPos(goUp
        ? { left, bottom: vh - b.top + gap, maxHeight, minWidth: Math.max(168, b.width) }
        : { left, top: b.bottom + gap, maxHeight, minWidth: Math.max(168, b.width) })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true) }
  }, [open, up])

  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => {
      const t = e.target as Node
      if (!ref.current?.contains(t) && !listRef.current?.contains(t)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', out)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', esc) }
  }, [open])

  // Rien de choisi dans cette liste (ex. « Autre langue » quand FR/EN/JP est choisi) : on écrit le titre, pas la 1re langue
  const now = options.find(o => o.code === value) ?? (placeholder ? { code: '', label: placeholder } as LangOption : options[0])
  return (
    <div className={'lm' + (up ? ' up' : '')} ref={ref}>
      <button type="button" className="lm-btn" aria-haspopup="listbox" aria-expanded={open} aria-label={`${label} : ${now.label}`} onClick={() => setOpen(o => !o)}>
        {now.flag ? <Flag code={now.flag} /> : <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3.8 6 3.8 9S15 18 12 21c-3-3-3.8-6-3.8-9S9 6 12 3Z" /></svg>}
        <span>{short ? now.tag ?? now.label : now.label}</span>
        <i aria-hidden />
      </button>
      {open && createPortal(
        <ul ref={listRef} className="lm-list lm-float" role="listbox" aria-label={label} style={pos ?? { visibility: 'hidden', top: 0, left: 0 }}>
          {options.map(o => (
            <li key={o.code}>
              <button type="button" role="option" aria-selected={o.code === value} onClick={() => { setOpen(false); if (o.code !== value) onChange(o.code) }}>
                {o.flag ? <Flag code={o.flag} /> : o.tag && <b className="lm-tag">{o.tag}</b>}{o.label}
              </button>
            </li>
          ))}
        </ul>,
        document.body,
      )}
    </div>
  )
}
