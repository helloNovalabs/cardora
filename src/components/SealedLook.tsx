import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { t as tr } from '../lib/i18n'
import type { Sealed } from '../lib/store'
import type { Vendor } from './Lang'
import { SealedInfo } from './SealedInfo'
import { VendorSheet } from './Vendors'

/** La photo d'un produit scellé du Marché : la toucher ouvre la même fiche complète que dans « Mon scellé », puis les vendeurs. */
export function SealedLook({ x, className, children, ...p }: { x: Sealed; className: string; children: ReactNode; links: Vendor[]; title: string; sub?: ReactNode; pic: ReactNode; price?: ReactNode; action?: ReactNode }) {
  const [open, setOpen] = useState(false), close = () => setOpen(false)
  return (
    <>
      <button type="button" className={className + ' look'} aria-haspopup="dialog" aria-label={tr('{n}, voir la fiche', { n: p.title })} onClick={() => setOpen(true)}>{children}</button>
      {open && createPortal(<VendorSheet {...p} more={x.src ? <SealedInfo x={x} onClose={close} bare /> : undefined} onClose={close} />, document.body)}
    </>
  )
}
