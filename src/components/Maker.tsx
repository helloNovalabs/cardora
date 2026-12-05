import { t as tr } from '../lib/i18n'

/** « Un projet de » + logo BRILVA Labs : noir en mode clair, blanc en mode sombre. */
export function Maker() {
  return (
    <div className="maker">
      <span>{tr('Un projet de')}</span>
      <img className="mk-light" src="/brand/brilva-labs-noir.png" alt="BRILVA Labs" width={132} height={79} loading="lazy" />
      <img className="mk-dark" src="/brand/brilva-labs-blanc.png" alt="" width={132} height={79} loading="lazy" />
    </div>
  )
}
