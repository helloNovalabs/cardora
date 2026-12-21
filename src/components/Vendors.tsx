import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { t as tr } from '../lib/i18n'
import type { Vendor } from './Lang'

/** Le vrai logo du site (public/shops). */
export const ShopLogo = ({ name }: { name: string }) => <img className="shop-l" src={`/shops/${name.toLowerCase()}.${name === 'eBay' ? 'svg' : 'webp'}`} alt="" draggable={false} onError={e => { e.currentTarget.style.visibility = 'hidden' }} />

/** La liste complète : un site par ligne, la recherche déjà faite. */
export function VendorList({ links }: { links: Vendor[] }) {
  return (
    <ul className="vendors">
      {links.map(l => (
        <li key={l.name}><a href={l.url} target="_blank" rel="noreferrer"><ShopLogo name={l.name} /><span><b>{l.name}</b><small>{tr(l.about)}</small></span><em>{tr('Voir')}</em></a></li>
      ))}
    </ul>
  )
}

function VendorSheet({ links, title, sub, pic, price, onClose }: { links: Vendor[]; title: string; sub?: ReactNode; pic: ReactNode; price?: ReactNode; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k); document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [onClose])
  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet sell" role="dialog" aria-modal="true" aria-label={tr('Où l’acheter')} onClick={e => e.stopPropagation()}>
        <div className="sheet-grip" />
        <div className="sell-top">
          <span className="sell-pic vend-pic">{pic}</span>
          <div style={{ minWidth: 0 }}>
            <h2 className="vend-h">{title}</h2>
            {sub && <p className="muted small">{sub}</p>}
            {price && <p className="vend-p">{price}</p>}
          </div>
        </div>
        <VendorList links={links} />
        <p className="muted tiny">{tr('Cardora ne vend rien : chaque site s’ouvre avec la recherche déjà faite. Vérifie la langue et l’état avant de payer.')}</p>
        <button className="btn ghost" onClick={onClose}>{tr('Fermer')}</button>
      </div>
    </div>
  )
}

/** Sur une tuile : le premier vendeur, et le bouton qui ouvre tous les autres. */
export function VendorButtons(p: { links: Vendor[]; title: string; sub?: ReactNode; pic: ReactNode; price?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const first = p.links[0]
  return (
    <>
      <button className="btn sm primary" onClick={() => setOpen(true)} aria-haspopup="dialog">{tr('Où l’acheter ({n} sites)', { n: p.links.length })}</button>
      {first && <a className="btn sm" href={first.url} target="_blank" rel="noreferrer"><ShopLogo name={first.name} />{first.name}</a>}
      {open && createPortal(<VendorSheet {...p} onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}
