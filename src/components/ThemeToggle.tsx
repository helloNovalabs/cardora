import { t as tr } from '../lib/i18n'
import { setTheme, useTheme } from '../lib/theme'
import { IMoon, ISun } from './Icons'

/** Le bouton clair / sombre : l'icône montre ce qu'on obtient en touchant. */
export function ThemeToggle({ withLabel }: { withLabel?: boolean }) {
  const theme = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'
  const label = next === 'dark' ? tr('Passer en sombre') : tr('Passer en clair')
  return (
    <button type="button" className={'theme-tg' + (withLabel ? ' wide' : '')} onClick={() => setTheme(next)} aria-label={label} title={label}>
      {next === 'dark' ? <IMoon /> : <ISun />}
      {withLabel && <span>{next === 'dark' ? tr('Mode sombre') : tr('Mode clair')}</span>}
    </button>
  )
}
