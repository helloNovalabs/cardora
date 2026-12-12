import { isScanned, type Owned } from '../lib/store'
import { t as tr } from '../lib/i18n'
import { IScan } from './Icons'

/** Badge « Scannée » : au moins un exemplaire a été ajouté en scannant la carte. `small` = icône seule (classeur). */
export function ScanBadge({ o, small, className }: { o?: Owned | null; small?: boolean; className?: string }) {
  if (!o || !isScanned(o)) return null
  const label = tr('Scannée')
  return (
    <span className={'scan-badge' + (small ? ' sm' : '') + (className ? ' ' + className : '')} title={tr('Ajoutée en scannant la carte')} aria-label={label}>
      <IScan />{!small && <span>{label}</span>}
    </span>
  )
}
