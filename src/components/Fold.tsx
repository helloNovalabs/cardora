import { useState, type ReactNode } from 'react'
import { IChevron } from './Icons'

/** Une partie repliée : son contenu n'est chargé qu'une fois ouverte. */
export function Fold({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className={'fold' + (open ? ' on' : '')}>
      <button type="button" className="ln" aria-expanded={open} onClick={() => setOpen(o => !o)}>{icon}<span>{title}</span><IChevron /></button>
      {open && <div className="fold-in">{children}</div>}
    </div>
  )
}
